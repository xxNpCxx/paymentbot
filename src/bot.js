import { Telegraf, session, Scenes } from 'telegraf';
import express from 'express';
import { BOT_TOKEN, OPERATOR_USERNAME, CURRENCIES } from './config.js';
import { mainMenu, mainInlineMenu, mainMenuButton } from './keyboards.js';
import { buyScene } from './handlers/buy.js';
import { registerMenuHandlers } from './handlers/menu.js';
import analytics from './analytics.js';
import { upsertUser } from './users.pg.js';

if (!BOT_TOKEN) {
  console.error('BOT_TOKEN не задан в .env');
  process.exit(1);
}

const bot = new Telegraf(BOT_TOKEN);

// FSM: сцена для покупки
const stage = new Scenes.Stage([buyScene]);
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
  if (ctx.from && !usersWithFreshKeyboard.has(ctx.from.id)) {
    try {
      await ctx.reply('Меню обновлено. Выберите действие:', mainMenu());
    } catch (e) {
      // Игнорируем ошибку, если не удалось отправить
    }
    usersWithFreshKeyboard.add(ctx.from.id);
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
    // Если пользователь в сцене, выходим из неё
    if (ctx.scene) {
      await ctx.scene.leave();
    }
    await ctx.reply('Выберите действие:', mainInlineMenu());
  } catch (error) {
    console.error('Ошибка при возврате в главное меню:', error);
  }
});

// Кнопки покупки (1-5)
bot.hears(new RegExp(`^Купить (${Object.keys(CURRENCIES).join('|')})$`, 'i'), async (ctx) => {
  await ctx.deleteMessage().catch(() => {});
  await ctx.scene.enter('buy');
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
      await ctx.reply('Произошла ошибка. Нажмите кнопку ниже для возврата в главное меню.', mainMenuButton());
    } catch (finalError) {
      console.error('Не удалось отправить даже кнопку главного меню:', finalError);
    }
  }
});

// --- WEBHOOK SETUP ---
const app = express();
app.use(express.json());

const path = `/${BOT_TOKEN}`;
app.use(path, (req, res) => {
  bot.handleUpdate(req.body, res);
});

// Healthcheck endpoint
app.get('/health', (req, res) => {
  res.status(200).send('OK');
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, async () => {
  console.log(`Server running on port ${PORT}`);
  
  // Установить webhook для Telegram
  const webhookUrl = process.env.WEBHOOK_URL;
  await bot.telegram.setWebhook(webhookUrl);
  console.log('Webhook set:', webhookUrl);
});

// Graceful shutdown
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM')); 