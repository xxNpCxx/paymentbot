import { Telegraf, session, Scenes } from 'telegraf';
import express from 'express';
import { BOT_TOKEN, CURRENCIES } from './config.js';
import { mainInlineMenu, mainReplyMenu } from './keyboards.js';
import { buyScene } from './handlers/buy.js';
import { registerMenuHandlers } from './handlers/menu.js';
import analytics from './analytics.js';
import { upsertUser } from './users.pg.js';
import { operatorScene } from './operator-fsm.js';
import { isOperator } from './operator-utils.js';
import { Pool } from 'pg';

if (!BOT_TOKEN) {
  console.error('BOT_TOKEN не задан в .env');
  process.exit(1);
}

// Создаем пул для передачи в FSM оператора
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});
console.log('[INIT] pool created:', !!pool);

const bot = new Telegraf(BOT_TOKEN);

// FSM: сцена для покупки и оператора
const stage = new Scenes.Stage([buyScene, operatorScene]);
bot.use(session());
bot.use(stage.middleware());

// Глобальный Set для отслеживания пользователей с обновлённой клавиатурой
const usersWithFreshKeyboard = new Set();

// Меню и общие обработчики
bot.use(async (ctx, next) => {
  const isNewUser = await upsertUser(ctx);
  if (isNewUser && ctx.from) {
    analytics.track('new_user', {
      distinct_id: ctx.from.id,
      username: ctx.from.username,
      first_name: ctx.from.first_name,
      last_name: ctx.from.last_name,
      language_code: ctx.from.language_code,
      is_bot: ctx.from.is_bot,
      joined_at: new Date().toISOString()
    });
  }
  // --- Обновление клавиатуры при первом сообщении после деплоя ---
  // Убрано автоматическое отправление клавиатуры для предотвращения дублирования
  if (ctx.from && !usersWithFreshKeyboard.has(ctx.from.id)) {
    usersWithFreshKeyboard.add(ctx.from.id);
  }
  return next();
});

bot.use(async (ctx, next) => {
  // Проверяем статус пользователя
  const userId = ctx.from?.id;
  if (!userId) return next();
  // Получаем статус из базы
  let isBlocked = false;
  try {
    const res = await pool.query('SELECT is_blocked FROM users WHERE telegram_id = $1', [userId]);
    isBlocked = res.rows[0]?.is_blocked;
  } catch (e) {
    console.error('[middleware] Ошибка проверки блокировки:', e);
    // В случае ошибки — не блокируем пользователя
    return next();
  }
  if (isBlocked) {
    // Если пользователь уже обращался в поддержку — блокируем всё
    if (ctx.session?.supportRequested) {
      await ctx.reply('🚫 Вы заблокированы. Дальнейшее общение с ботом невозможно.');
      return;
    }
    // Разрешаем только обращение в поддержку
    const text = ctx.message?.text || ctx.callbackQuery?.data || '';
    const isSupport = text === 'Связь с оператором' || text === '/support' || text === 'support';
    if (isSupport) {
      ctx.session.supportRequested = true;
      return next();
    } else {
      await ctx.reply('🚫 Вы заблокированы. Для связи с поддержкой используйте кнопку ниже.', {
        reply_markup: {
          keyboard: [[{ text: 'Связь с оператором' }]],
          resize_keyboard: true,
          one_time_keyboard: true
        }
      });
      return;
    }
  }
  // Если пользователь был разблокирован — сбрасываем флаг
  if (ctx.session?.supportRequested) {
    ctx.session.supportRequested = false;
  }
  return next();
});
registerMenuHandlers(bot, stage);

// --- Антиспам: не более 15 запросов в минуту на пользователя ---
const rateLimitMap = new Map();
const RATE_LIMIT = 15;
const RATE_WINDOW = 60 * 1000; // 1 минута

bot.use(async (ctx, next) => {
  const userId = ctx.from?.id;
  if (!userId) return next();
  const now = Date.now();
  let entry = rateLimitMap.get(userId);
  if (!entry || now - entry.start > RATE_WINDOW) {
    entry = { count: 0, start: now };
  }
  entry.count++;
  if (entry.count > RATE_LIMIT) {
    if (!entry.warned || now - entry.warned > 5000) {
      entry.warned = now;
      await ctx.reply('⏳ Слишком много запросов! Пожалуйста, не чаще 15 раз в минуту.');
    }
    rateLimitMap.set(userId, entry);
    return;
  }
  rateLimitMap.set(userId, entry);
  return next();
});

// Кнопка "Главное меню" - возврат в главное меню из любого места (высший приоритет)
bot.hears('🏠 Главное меню', async (ctx) => {
  try {
    if (ctx.scene) {
      await ctx.scene.leave();
    }
    await ctx.reply('🏠 Главное меню', mainInlineMenu());
  } catch (error) {
    console.error('Ошибка при возврате в главное меню:', error);
  }
});

// Кнопка "Панель управления" - вход в FSM оператора
bot.hears('👨‍💼 Панель управления', async (ctx) => {
  if (!isOperator(ctx)) {
    await ctx.reply('❌ У вас нет прав оператора');
    return;
  }
  console.log('[FSM] Перед входом в сцену, pool:', !!pool, 'user:', ctx.from?.id, 'username:', ctx.from?.username);
  await ctx.scene.enter('operator', { pool });
});

// Обработчик для inline-кнопки "Главное меню"
bot.action('main_menu', async (ctx) => {
  await ctx.answerCbQuery();
  try {
    if (ctx.scene) {
      await ctx.scene.leave();
    }
    await ctx.reply('🏠 Главное меню', mainInlineMenu());
  } catch (error) {
    console.error('Ошибка при возврате в главное меню:', error);
  }
});

// Обработчик для кнопки "Панель управления" (inline)
bot.action('operator_panel', async (ctx) => {
  await ctx.answerCbQuery();
  if (!isOperator(ctx)) {
    await ctx.reply('❌ У вас нет прав оператора');
    return;
  }
  if (ctx.scene) {
    await ctx.scene.leave();
  }
  console.log('[FSM] Перед входом в сцену, pool:', !!pool, 'user:', ctx.from?.id, 'username:', ctx.from?.username);
  await ctx.scene.enter('operator', { pool });
});

// Кнопки покупки (1-5)
bot.hears(new RegExp(`^Купить (${Object.keys(CURRENCIES).join('|')})$`, 'i'), async (ctx) => {
  await ctx.deleteMessage().catch(() => {});
  await ctx.scene.enter('buy', { pool });
});

// Вход в FSM оператора по команде
bot.command('operator', async (ctx) => {
  console.log('[FSM] Перед входом в сцену, pool:', !!pool, 'user:', ctx.from?.id, 'username:', ctx.from?.username);
  await ctx.scene.enter('operator', { pool });
});

// Команда для получения chat_id
bot.command('myid', async (ctx) => {
  const userId = ctx.from.id;
  const username = ctx.from.username || 'не задан';
  const firstName = ctx.from.first_name || '';
  const lastName = ctx.from.last_name || '';
  
  const message = `🆔 Ваши данные:\n\n` +
    `📱 Chat ID: \`${userId}\`\n` +
    `👤 Username: @${username}\n` +
    `📝 Имя: ${firstName} ${lastName}\n\n` +
    `💡 Для копирования Chat ID выделите число выше`;
  
  await ctx.reply(message, { parse_mode: 'Markdown' });
});

// Выводим chat_id пользователя в консоль при любом сообщении
bot.on('message', (ctx) => {
  console.log('User chat id:', ctx.from.id, 'username:', ctx.from.username);
});

// Глобальная обработка ошибок
bot.catch(async (err, ctx) => {
  console.error('Ошибка в обработчике:', err);
  
  // Отслеживаем глобальные ошибки
  if (ctx.from?.id) {
    analytics.trackError(ctx.from.id, err, { 
      context: 'global_handler',
      scene: ctx.scene?.current?.id || 'none',
      username: ctx.from.username
    });
  }
  
  try {
    await ctx.reply('Произошла ошибка. Вы возвращены в главное меню.', mainInlineMenu());
    // Если пользователь был в сцене, выходим из неё
    if (ctx.scene) {
      await ctx.scene.leave();
    }
  } catch (replyError) {
    console.error('Не удалось отправить сообщение об ошибке:', replyError);
    // Если не удалось отправить главное меню, отправляем хотя бы кнопку "Главное меню"
    try {
      await ctx.reply('Произошла ошибка. Нажмите кнопку ниже для возврата в главное меню.', mainReplyMenu(isOperator(ctx)));
    } catch (finalError) {
      console.error('Не удалось отправить даже кнопку главного меню:', finalError);
    }
  }
});

// Глобальный обработчик выхода в главное меню из любой сцены
bot.command('mainmenu', async (ctx) => {
  if (ctx.scene && ctx.scene.current) {
    await ctx.scene.leave();
  }
  await ctx.reply('🏠 Главное меню', mainInlineMenu());
});
bot.hears('🏠 Главное меню', async (ctx) => {
  if (ctx.scene && ctx.scene.current) {
    await ctx.scene.leave();
  }
  await ctx.reply('🏠 Главное меню', mainInlineMenu());
});
// Глобальный обработчик перехода в панель управления из любой сцены
bot.command('operator', async (ctx) => {
  if (!isOperator(ctx)) {
    await ctx.reply('❌ У вас нет прав оператора');
    return;
  }
  if (ctx.scene && ctx.scene.current) {
    await ctx.scene.leave();
  }
  await ctx.scene.enter('operator', { pool });
});
bot.hears('👨‍💼 Панель управления', async (ctx) => {
  if (!isOperator(ctx)) {
    await ctx.reply('❌ У вас нет прав оператора');
    return;
  }
  if (ctx.scene && ctx.scene.current) {
    await ctx.scene.leave();
  }
  await ctx.scene.enter('operator', { pool });
});

// --- WEBHOOK SETUP ---
const app = express();
app.use(express.json());

const path = `/${BOT_TOKEN}`;
app.use(path, (req, res) => {
  bot.handleUpdate(req.body, res);
});

// Healthcheck endpoint для Render.com
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: process.env.npm_package_version || '1.0.0',
    environment: process.env.NODE_ENV || 'development'
  });
});

// Простой health check для load balancer
app.get('/health/simple', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Запускаем сервер только если не в тестовом окружении
if (process.env.NODE_ENV !== 'test') {
const PORT = process.env.PORT || 3000;
app.listen(PORT, async () => {
  console.log(`Server running on port ${PORT}`);
  
  // Установить webhook для Telegram
    const webhookUrl = process.env.WEBHOOK_URL;
    if (webhookUrl) {
  await bot.telegram.setWebhook(webhookUrl);
  console.log('Webhook set:', webhookUrl);
    } else {
      console.log('WEBHOOK_URL not set, using polling mode');
      bot.launch();
    }
});
}

// Graceful shutdown
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM')); 