/* eslint-disable no-unused-vars, unused-imports/no-unused-imports */
import { Telegraf, session, Scenes } from 'telegraf';
import express from 'express';
import { BOT_TOKEN, CURRENCIES, pool } from './config.js';
import { mainInlineMenu, mainReplyMenu } from './keyboards.js';
import { buyScene } from './handlers/buy.js';
import { dealScene } from './handlers/deal-fsm.js';
import { userDealsScene } from './handlers/user-deals.js';
import { registerMenuHandlers } from './handlers/menu.js';
import analytics from './analytics.js';
import { upsertUser } from './users.pg.js';
import { operatorScene } from './operator-fsm.js';
import { isOperator } from './operator-utils.js';
import { startAutoCancelScheduler } from './deal-auto-cancel.js';
import { markEarningAsPaid, getReferralEarningsStats } from './referral-earnings.pg.js';
import { setCommissionPercent, getCommissionPercent, setReferralCommissionPercent } from './utils/settings.pg.js';
import { checkRole } from './utils/settings.pg.js';
import { getOperatorIds, setSetting } from './utils/settings.pg.js';
import { createRequire } from 'module';
import { sendMainMenu } from './utils/send-main-menu.js';
import { authMiddleware } from './utils/auth-middleware.js';
import permissionsService from './utils/permissions.service.js';
import { registerAllProtectedHandlers } from './utils/auto-handler-registry.js';
const require = createRequire(import.meta.url);
// Удалён импорт Telegraf package.json и логирование версии

const manageOperatorsScene = new Scenes.BaseScene('manage_operators');

manageOperatorsScene.enter(async (ctx) => {
  await ctx.reply('Управление операторами:\n1. Добавить оператора\n2. Удалить оператора\n3. Показать список\n\nОтправьте:\n- "+<id>" чтобы добавить (например, +123456789)\n- "-<id>" чтобы удалить (например, -123456789)\n- "list" чтобы посмотреть текущих операторов\n- "отмена" для выхода');
});

manageOperatorsScene.on('text', async (ctx) => {
  const text = ctx.message.text.trim();
  if (text.toLowerCase() === 'отмена') {
    await ctx.reply('Выход из управления операторами.');
    return ctx.scene.leave();
  }
  if (text.toLowerCase() === 'list') {
    const ops = await getOperatorIds();
    await ctx.reply('Текущие операторы:\n' + (ops.length ? ops.join(', ') : 'Нет операторов'));
    return;
  }
  if (/^\+\d+$/.test(text)) {
    const id = text.slice(1);
    let ops = await getOperatorIds();
    if (!ops.includes(id)) ops.push(id);
    await setSetting('operator_ids', ops.join(','));
    await ctx.reply(`Оператор ${id} добавлен.`);
    return;
  }
  if (/^-\d+$/.test(text)) {
    const id = text.slice(1);
    let ops = await getOperatorIds();
    ops = ops.filter(op => op !== id);
    await setSetting('operator_ids', ops.join(','));
    await ctx.reply(`Оператор ${id} удалён.`);
    return;
  }
  await ctx.reply('Неизвестная команда. Используйте +id, -id, list или отмена.');
});

if (!BOT_TOKEN) {
  console.error('BOT_TOKEN не задан в .env');
  process.exit(1);
}

console.log('[INIT] pool created:', !!pool);

const bot = new Telegraf(BOT_TOKEN);

// Глобальный обработчик /start ДО stage.middleware
bot.use(async (ctx, next) => {
  if (ctx.message && typeof ctx.message.text === 'string' && ctx.message.text.startsWith('/start')) {
    console.log('[DEBUG] /start обработан в глобальном middleware, user:', ctx.from?.id, ctx.from?.username);
    if (ctx.scene && ctx.scene.current) {
      await ctx.scene.leave();
    }
    await handleStart(ctx);
    return; // Не передавать дальше!
  }
  return next();
});

// FSM: сцена для покупки, сделок, пользователей и оператора
const stage = new Scenes.Stage([buyScene, dealScene, userDealsScene, operatorScene]);
bot.use(session());
bot.use(authMiddleware);
bot.use(stage.middleware());

// Добавляю сцену в stage
stage.register(manageOperatorsScene);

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
    await sendMainMenu(ctx);
  } catch (error) {
    console.error('Ошибка при возврате в главное меню:', error);
  }
});

// Кнопка "Мои сделки" - вход в FSM пользовательских сделок
bot.hears('💰 Мои сделки', async (ctx) => {
  console.log('[FSM] Вход в user_deals, user:', ctx.from?.id, 'username:', ctx.from?.username);
  await ctx.scene.enter('user_deals');
});

// Кнопка "Панель управления" - вход в FSM оператора
bot.hears('👨‍💼 Панель управления', async (ctx) => {
  const { canAccess } = await import('./utils/auth-middleware.js');
  
  if (!canAccess(ctx, 'operator_panel')) {
    await ctx.reply('❌ У вас нет доступа к панели оператора');
    return;
  }
  console.log('[FSM] Перед входом в сцену, pool:', !!pool, 'user:', ctx.from?.id, 'username:', ctx.from?.username);
  await ctx.scene.enter('operator', { pool });
});

// Обработчик для inline-кнопки "Главное меню"
bot.action('main_menu', async (ctx) => {
  await ctx.answerCbQuery();
  if (ctx.scene && ctx.scene.current) {
    await ctx.scene.leave();
  }
  await sendMainMenu(ctx);
});

// Обработчик для кнопки "Мои сделки" (inline)
bot.action('user_deals_panel', async (ctx) => {
  await ctx.answerCbQuery();
  if (ctx.scene) {
    await ctx.scene.leave();
  }
  console.log('[FSM] Вход в user_deals через inline, user:', ctx.from?.id, 'username:', ctx.from?.username);
  await ctx.scene.enter('user_deals');
});

// Обработчик для кнопки "Панель управления" (inline)
bot.action('operator_panel', async (ctx) => {
  await ctx.answerCbQuery();
  const { canAccess } = await import('./utils/auth-middleware.js');
  
  if (!canAccess(ctx, 'operator_panel')) {
    await ctx.reply('❌ У вас нет доступа к панели оператора');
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
  const { canAccess } = await import('./utils/auth-middleware.js');
  
  if (!canAccess(ctx, 'operator')) {
    await ctx.reply('❌ У вас нет доступа к панели оператора');
    return;
  }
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

// Команда для выплаты реферального начисления (только для операторов)
bot.command(/^pay_earning_(\d+)$/, async (ctx) => {
  const { canAccess } = await import('./utils/auth-middleware.js');
  
  if (!canAccess(ctx, 'operator_panel')) {
    await ctx.reply('❌ У вас нет доступа к панели оператора');
    return;
  }
  
  const earningId = parseInt(ctx.match[1]);
  
  try {

    // Отмечаем начисление как выплаченное
    const earning = await markEarningAsPaid(earningId, ctx.from.id);
    
    await ctx.reply(`✅ Реферальное начисление #${earningId} отмечено как выплаченное.\n\n` +
                    `💰 Сумма: ${earning.commission_amount} RUB\n` +
                    `👤 Реферер: ${earning.referrer_id}\n` +
                    `📅 Дата: ${new Date(earning.paid_at).toLocaleDateString('ru-RU')}`);
    
    // Уведомляем реферера о выплате
    try {
      await ctx.telegram.sendMessage(
        earning.referrer_id,
        `💰 Ваше реферальное начисление выплачено!\n\n` +
        `💵 Сумма: ${earning.commission_amount} RUB\n` +
        `📋 Сделка: #${earning.deal_id}\n` +
        `📅 Дата выплаты: ${new Date(earning.paid_at).toLocaleDateString('ru-RU')}\n\n` +
        `Спасибо за приглашение друзей!`
      );
    } catch (notifyError) {
      console.warn(`Не удалось уведомить пользователя ${earning.referrer_id} о выплате:`, notifyError.message);
    }
    
  } catch (err) {
    console.error('[bot] Ошибка выплаты начисления:', err);
    await ctx.reply(`❌ Ошибка выплаты начисления: ${err.message}`);
  }
});

// Команда для массовой выплаты всех начислений пользователя
bot.command(/^pay_earnings_(\d+)$/, async (ctx) => {
  if (!isOperator(ctx)) {
    await ctx.reply('❌ У вас нет прав оператора');
    return;
  }
  
  const userId = parseInt(ctx.match[1]);
  
  try {
    const stats = await getReferralEarningsStats(userId);
    
    if (!stats.pending_amount || stats.pending_amount <= 0) {
      await ctx.reply(`❌ У пользователя ${userId} нет невыплаченных начислений.`);
      return;
    }
    
    // Получаем все невыплаченные начисления пользователя
    const { getReferralEarnings } = await import('./referral-earnings.pg.js');
    const pendingEarnings = await getReferralEarnings(userId, 'PENDING');
    
    let paidCount = 0;
    let totalAmount = 0;
    
    for (const earning of pendingEarnings) {
      try {
        await markEarningAsPaid(earning.id, earning.referrer_id);
        paidCount++;
        totalAmount += parseFloat(earning.commission_amount);
      } catch (err) {
        console.error(`Ошибка выплаты начисления ${earning.id}:`, err);
      }
    }
    
    await ctx.reply(`✅ Выплачено ${paidCount} начислений на сумму ${totalAmount.toFixed(2)} RUB пользователю ${userId}.`);
    
    // Уведомляем пользователя
    try {
      await ctx.telegram.sendMessage(
        userId,
        `💰 Все ваши реферальные начисления выплачены!\n\n` +
        `💵 Сумма: ${totalAmount.toFixed(2)} RUB\n` +
        `📋 Количество: ${paidCount} начислений\n` +
        `📅 Дата: ${new Date().toLocaleDateString('ru-RU')}\n\n` +
        `Спасибо за приглашение друзей!`
      );
    } catch (notifyError) {
      console.warn(`Не удалось уведомить пользователя ${userId} о выплате:`, notifyError.message);
    }
    
  } catch (err) {
    console.error('[bot] Ошибка массовой выплаты:', err);
    await ctx.reply(`❌ Ошибка массовой выплаты: ${err.message}`);
  }
});

// Команда для установки комиссии (только для пользователя с id 161693997)
bot.command('set_commission', async (ctx) => {
  if (ctx.from.id !== 161693997) {
    await ctx.reply('❌ У вас нет прав для изменения комиссии.');
    return;
  }
  const args = ctx.message.text.split(' ');
  if (args.length !== 2) {
    await ctx.reply('Использование: /set_commission <доля>\nНапример: /set_commission 0.15 (15%)');
    return;
  }
  const percent = parseFloat(args[1]);
  if (isNaN(percent) || percent < 0 || percent > 1) {
    await ctx.reply('Ошибка: процент должен быть числом от 0 до 1. Например: 0.2 для 20%.');
    return;
  }
  try {
    await setCommissionPercent(percent);
    await ctx.reply(`✅ Комиссия успешно обновлена: ${(percent * 100).toFixed(2)}%`);
  } catch (e) {
    await ctx.reply('Ошибка при сохранении комиссии: ' + e.message);
  }
});

bot.command('get_commission', async (ctx) => {
  if (ctx.from.id !== 161693997) {
    await ctx.reply('❌ У вас нет прав для просмотра комиссии.');
    return;
  }
  const percent = await getCommissionPercent();
  await ctx.reply(`Текущая комиссия: ${(percent * 100).toFixed(2)}%`);
});

// Выводим chat_id пользователя в консоль при любом сообщении
bot.on('message', (ctx) => {
  console.log('[DEBUG] Любое сообщение:', ctx.message.text, ctx.from?.id, ctx.from?.username);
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
    await sendMainMenu(ctx);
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

// --- Универсальная функция для отправки главного меню (баннер + inline меню) ---
// Удалить локальную функцию sendMainMenu(ctx)

// Глобальный обработчик выхода в главное меню из любой сцены
bot.command('mainmenu', async (ctx) => {
  if (ctx.scene && ctx.scene.current) {
    await ctx.scene.leave();
  }
  await sendMainMenu(ctx);
});
bot.hears('🏠 Главное меню', async (ctx) => {
  if (ctx.scene && ctx.scene.current) {
    await ctx.scene.leave();
  }
  await sendMainMenu(ctx);
});
// Глобальный обработчик перехода в панель управления из любой сцены
bot.command('operator', async (ctx) => {
  const { canAccess } = await import('./utils/auth-middleware.js');
  
  if (!canAccess(ctx, 'operator')) {
    await ctx.reply('❌ У вас нет доступа к панели оператора');
    return;
  }
  if (ctx.scene && ctx.scene.current) {
    await ctx.scene.leave();
  }
  await ctx.scene.enter('operator', { pool });
});
bot.hears('👨‍💼 Панель управления', async (ctx) => {
  const { canAccess } = await import('./utils/auth-middleware.js');
  
  if (!canAccess(ctx, 'operator_panel')) {
    await ctx.reply('❌ У вас нет доступа к панели оператора');
    return;
  }
  if (ctx.scene && ctx.scene.current) {
    await ctx.scene.leave();
  }
  await ctx.scene.enter('operator', { pool });
});

// Обработчик кнопки "Настройки" для администраторов
bot.hears('⚙️ Настройки', async (ctx) => {
  const { canAccess } = await import('./utils/auth-middleware.js');
  
  if (!canAccess(ctx, 'admin_settings')) {
    await ctx.reply('❌ У вас нет доступа к настройкам');
    return;
  }
  
  await ctx.reply('⚙️ Настройки\n\nВыберите действие:', {
    reply_markup: {
      inline_keyboard: [
        [{ text: 'Управление операторами', callback_data: 'manage_operators' }],
        [{ text: '⚡ Команды управления', callback_data: 'admin_commands' }],
        [{ text: '⬅️ Назад', callback_data: 'admin_settings_back' }]
      ]
    }
  });
});

const REVIEW_GROUP_URL = process.env.REVIEW_GROUP_URL || 'https://t.me/your_review_group';
const NEWS_CHANNEL_URL = process.env.NEWS_CHANNEL_URL || 'https://t.me/your_news_channel';

console.log('=== DIAGNOSTICS START ===');
console.log('BOT_TOKEN:', BOT_TOKEN);
console.log('NODE_ENV:', process.env.NODE_ENV);
console.log('REVIEW_GROUP_URL:', process.env.REVIEW_GROUP_URL);
console.log('NEWS_CHANNEL_URL:', process.env.NEWS_CHANNEL_URL);
console.log('=== DIAGNOSTICS END ===');

// Глобальный логгер всех update
bot.use(async (ctx, next) => {
  console.log('[DIAG] update:', JSON.stringify(ctx.update));
  console.log('[DIAG] updateType:', ctx.updateType);
  if (ctx.message) console.log('[DIAG] ctx.message:', ctx.message);
  if (ctx.startPayload) console.log('[DIAG] ctx.startPayload:', ctx.startPayload);
  if (ctx.session) console.log('[DIAG] ctx.session:', ctx.session);
  if (ctx.from) console.log('[DIAG] ctx.from:', ctx.from);
  if (ctx.chat) console.log('[DIAG] ctx.chat:', ctx.chat);
  return next();
});

// --- Логика старта вынесена в отдельную функцию ---
async function handleStart(ctx) {
  console.log('[DEBUG] handleStart вызван, user:', ctx.from?.id, ctx.from?.username);
  try {
    const payload = ctx.startPayload || (ctx.message && ctx.message.text && ctx.message.text.split(' ')[1]);
    if (payload && !isNaN(Number(payload))) {
      const referrerId = Number(payload);
      const userId = ctx.from.id;
      const username = ctx.from.username;
      if (referrerId !== userId) {
        const { addReferral } = await import('./referrals.pg.js');
        const added = await addReferral(referrerId, userId);
        if (added) {
          console.log(`[referrals] Пользователь ${userId} пришёл по рефералу ${referrerId}`);
          let newUser = username ? `@${username}` : `tg://user?id=${userId}`;
          try {
            await ctx.telegram.sendMessage(referrerId, `У вас новый реферал: ${newUser}`);
          } catch (notifyErr) {
            console.warn(`[referrals] Не удалось отправить уведомление рефереру ${referrerId}:`, notifyErr.message);
          }
        }
      } else {
        console.log(`[referrals] Самореферал: ${userId}`);
      }
    }
  } catch (err) {
    console.error('[referrals] Ошибка работы с базой рефералов:', err);
  }
  
  // Права пользователя уже проверены в middleware и сохранены в сессии
  console.log('[handleStart] Права пользователя из сессии:', ctx.session?.userRights);
  await sendMainMenu(ctx);
}

bot.start(async (ctx) => {
  console.log('[DEBUG] /start обработчик вызван, user:', ctx.from?.id, ctx.from?.username);
  await handleStart(ctx);
});
bot.command('start', async (ctx) => {
  console.log('[DEBUG] /start через command() вызван, user:', ctx.from?.id, ctx.from?.username);
  await handleStart(ctx);
});

bot.hears('🏠 Главное меню', async (ctx) => {
  if (ctx.scene) {
    await ctx.scene.leave();
  }
  await sendMainMenu(ctx);
});

bot.action('admin_settings', async (ctx) => {
  const { canAccess } = await import('./utils/auth-middleware.js');
  
  if (!canAccess(ctx, 'admin_settings')) {
    await ctx.answerCbQuery('Нет доступа');
    return;
  }
  await ctx.editMessageText(
    '⚙️ Настройки\n\nВыберите действие:',
    {
      reply_markup: {
        inline_keyboard: [
          [{ text: 'Управление операторами', callback_data: 'manage_operators' }],
          [{ text: '⚡ Команды управления', callback_data: 'admin_commands' }],
          [{ text: '⬅️ Назад', callback_data: 'admin_settings_back' }]
        ]
      }
    }
  );
});

bot.action('manage_operators', async (ctx) => {
  const { canAccess } = await import('./utils/auth-middleware.js');
  
  if (!canAccess(ctx, 'manage_operators')) {
    await ctx.answerCbQuery('Нет доступа');
    return;
  }
  await ctx.answerCbQuery();
  await ctx.scene.enter('manage_operators');
});

// Обработчик кнопки "Команды управления"
bot.action('admin_commands', async (ctx) => {
  const { canAccess } = await import('./utils/auth-middleware.js');
  
  if (!canAccess(ctx, 'admin_settings')) {
    await ctx.answerCbQuery('Нет доступа');
    return;
  }
  
  await ctx.editMessageText(
    '⚡ Команды управления\n\n' +
    'Используйте эти команды для управления ролями пользователей:\n\n' +
    '👥 <b>Просмотр пользователей</b>\n' +
    '<code>/users</code> - список всех пользователей с ролями\n\n' +
    '🎭 <b>Статистика ролей</b>\n' +
    '<code>/roles</code> - количество пользователей в каждой роли\n\n' +
    '➕ <b>Назначение ролей</b>\n' +
    '<code>/role_123456789_admin</code> - назначить роль admin\n' +
    '<code>/role_123456789_operator</code> - назначить роль operator\n\n' +
    '➖ <b>Удаление ролей</b>\n' +
    '<code>/unrole_123456789_admin</code> - удалить роль admin\n\n' +
    '🔄 <b>Обновление прав</b>\n' +
    '<code>/refresh_123456789</code> - обновить права пользователя\n\n' +
    '💡 <b>Примеры использования:</b>\n' +
    '• <code>/role_987654321_operator</code> - назначить роль оператора\n' +
    '• <code>/unrole_555666777_admin</code> - удалить роль администратора\n' +
    '• <code>/refresh_123456789</code> - обновить права пользователя',
    {
      parse_mode: 'HTML',
      reply_markup: {
        inline_keyboard: [
          [{ text: '⬅️ Назад к настройкам', callback_data: 'admin_settings' }]
        ]
      }
    }
  );
});

// Обработчик кнопки "Назад" в настройках
bot.action('admin_settings_back', async (ctx) => {
  const { canAccess } = await import('./utils/auth-middleware.js');
  
  if (!canAccess(ctx, 'admin_settings')) {
    await ctx.answerCbQuery('Нет доступа');
    return;
  }
  
  // Возвращаемся в главное меню
  await sendMainMenu(ctx);
});

// Команды для управления ролями пользователей
bot.command('users', async (ctx) => {
  const { canAccess } = await import('./utils/auth-middleware.js');
  
  if (!canAccess(ctx, 'manage_operators')) {
    await ctx.reply('❌ У вас нет доступа к управлению пользователями');
    return;
  }
  
  try {
    const users = await permissionsService.getAllUsersWithRoles();
    
    if (users.length === 0) {
      await ctx.reply('📝 Пользователи не найдены');
      return;
    }
    
    let message = '👥 Список пользователей:\n\n';
    users.forEach((user, index) => {
      const displayName = user.username ? `@${user.username}` : `${user.first_name || 'Пользователь'} ${user.last_name || ''}`.trim();
      const roles = user.roles || 'user';
      const lastActive = user.last_active ? new Date(user.last_active).toLocaleDateString('ru-RU') : 'Неизвестно';
      
      message += `${index + 1}. ${displayName}\n`;
      message += `   ID: ${user.telegram_id}\n`;
      message += `   Роли: ${roles}\n`;
      message += `   Активность: ${lastActive}\n\n`;
    });
    
    await ctx.reply(message);
  } catch (error) {
    console.error('[USERS] Ошибка получения списка пользователей:', error);
    await ctx.reply('❌ Ошибка получения списка пользователей');
  }
});

bot.command('roles', async (ctx) => {
  const { canAccess } = await import('./utils/auth-middleware.js');
  
  if (!canAccess(ctx, 'manage_operators')) {
    await ctx.reply('❌ У вас нет доступа к управлению ролями');
    return;
  }
  
  try {
    const stats = await permissionsService.getRolesStatistics();
    
    let message = '🎭 Статистика ролей:\n\n';
    stats.forEach(role => {
      message += `• ${role.role_name}: ${role.users_count} пользователей\n`;
      message += `  ${role.description}\n\n`;
    });
    
    await ctx.reply(message);
  } catch (error) {
    console.error('[ROLES] Ошибка получения статистики ролей:', error);
    await ctx.reply('❌ Ошибка получения статистики ролей');
  }
});

// Команда для назначения роли пользователю
bot.command(/^role_(\d+)_(\w+)$/, async (ctx) => {
  const { canAccess } = await import('./utils/auth-middleware.js');
  
  if (!canAccess(ctx, 'manage_operators')) {
    await ctx.reply('❌ У вас нет доступа к управлению ролями');
    return;
  }
  
  const userId = ctx.match[1];
  const roleName = ctx.match[2];
  
  try {
    await permissionsService.updateUserRole(userId, roleName, ctx.from.id);
    await ctx.reply(`✅ Роль '${roleName}' назначена пользователю ${userId}`);
  } catch (error) {
    console.error(`[ROLE] Ошибка назначения роли ${roleName} пользователю ${userId}:`, error);
    await ctx.reply(`❌ Ошибка назначения роли: ${error.message}`);
  }
});

// Команда для удаления роли у пользователя
bot.command(/^unrole_(\d+)_(\w+)$/, async (ctx) => {
  const { canAccess } = await import('./utils/auth-middleware.js');
  
  if (!canAccess(ctx, 'manage_operators')) {
    await ctx.reply('❌ У вас нет доступа к управлению ролями');
    return;
  }
  
  const userId = ctx.match[1];
  const roleName = ctx.match[2];
  
  try {
    const removed = await permissionsService.removeUserRole(userId, roleName);
    if (removed) {
      await ctx.reply(`✅ Роль '${roleName}' удалена у пользователя ${userId}`);
    } else {
      await ctx.reply(`ℹ️ Роль '${roleName}' не была назначена пользователю ${userId}`);
    }
  } catch (error) {
    console.error(`[UNROLE] Ошибка удаления роли ${roleName} у пользователя ${userId}:`, error);
    await ctx.reply(`❌ Ошибка удаления роли: ${error.message}`);
  }
});

// Команда для обновления прав пользователя
bot.command(/^refresh_(\d+)$/, async (ctx) => {
  const { canAccess } = await import('./utils/auth-middleware.js');
  
  if (!canAccess(ctx, 'manage_operators')) {
    await ctx.reply('❌ У вас нет доступа к управлению ролями');
    return;
  }
  
  const userId = ctx.match[1];
  
  try {
    await permissionsService.refreshUserPermissions(userId);
    await ctx.reply(`✅ Права пользователя ${userId} обновлены`);
  } catch (error) {
    console.error(`[REFRESH] Ошибка обновления прав пользователя ${userId}:`, error);
    await ctx.reply(`❌ Ошибка обновления прав: ${error.message}`);
  }
});

// Перемещённый обработчик текста — ДОЛЖЕН быть после всех команд!
bot.on('text', async (ctx, next) => {
  console.log('[DEBUG] Любой текст:', ctx.message.text, ctx.from?.id, ctx.from?.username);
  console.log('[DIAG] ctx:', ctx);
  console.log('[DIAG] ctx.message:', ctx.message);
  console.log('[DIAG] ctx.updateType:', ctx.updateType);
  console.log('[DIAG] ctx.startPayload:', ctx.startPayload);
  console.log('[DIAG] ctx.session:', ctx.session);
  console.log('[DIAG] ctx.from:', ctx.from);
  console.log('[DIAG] ctx.chat:', ctx.chat);
  if (ctx.message && typeof ctx.message.text === 'string' && ctx.message.text.startsWith('/start')) {
    console.log('[DEBUG] /start обработан вручную через on(text), user:', ctx.from?.id, ctx.from?.username);
    await handleStart(ctx);
    return;
  }
  if (ctx.from.id === 161693997 && ctx.session.awaitingCommissionInput) {
    const input = ctx.message.text.trim();
    const percent = parseFloat(input);
    if (isNaN(percent) || percent < 0 || percent > 1) {
      await ctx.reply('Ошибка: процент должен быть числом от 0 до 1. Например: 0.2 для 20%.');
      return;
    }
    await setCommissionPercent(percent);
    await ctx.reply(`✅ Комиссия за покупку успешно обновлена: ${(percent * 100).toFixed(2)}%`);
    ctx.session.awaitingCommissionInput = false;
    return;
  }
  if (ctx.from.id === 161693997 && ctx.session.awaitingReferralCommissionInput) {
    const input = ctx.message.text.trim();
    const percent = parseFloat(input);
    if (isNaN(percent) || percent < 0 || percent > 1) {
      await ctx.reply('Ошибка: процент должен быть числом от 0 до 1. Например: 0.25 для 25%.');
      return;
    }
    await setReferralCommissionPercent(percent);
    await ctx.reply(`✅ Реферальная комиссия успешно обновлена: ${(percent * 100).toFixed(2)}%`);
    ctx.session.awaitingReferralCommissionInput = false;
    return;
  }
  await next();
});

bot.command('adminmenu', async (ctx) => {
  const { canAccess } = await import('./utils/auth-middleware.js');
  
  if (!canAccess(ctx, 'adminmenu')) {
    await ctx.reply('❌ У вас нет доступа к админ меню');
    return;
  }
  // Удаляем старую клавиатуру
  await ctx.reply(' ', { reply_markup: { remove_keyboard: true } });
  // Отправляем новую клавиатуру
  await ctx.reply('Тестовая клавиатура:', {
    reply_markup: {
      keyboard: [['⚙️ Настройки']],
      resize_keyboard: true,
      one_time_keyboard: false,
      persistent: true
    }
  });
});

bot.command('forcekeyboard', async (ctx) => {
  const { canAccess } = await import('./utils/auth-middleware.js');
  
  if (!canAccess(ctx, 'forcekeyboard')) {
    await ctx.reply('❌ У вас нет доступа к этой команде');
    return;
  }
  await ctx.reply(' ', { reply_markup: { remove_keyboard: true } });
  await ctx.reply('Тестовая клавиатура:', {
    reply_markup: {
      keyboard: [['⚙️ Настройки']],
      resize_keyboard: true,
      one_time_keyboard: false,
      persistent: true
    }
  });
});

// Инициализация сервиса прав доступа
async function initializePermissions() {
  try {
    await permissionsService.initialize();
    console.log('[BOT] Сервис прав доступа инициализирован');
  } catch (error) {
    console.error('[BOT] Ошибка инициализации сервиса прав:', error);
  }
}

// Инициализируем сервис прав при запуске
initializePermissions();

// Автоматически регистрируем все защищенные обработчики
async function initializeHandlers() {
  try {
    // Ждем инициализации сервиса прав
    await permissionsService.initialize();
    
    // Регистрируем все защищенные обработчики
    registerAllProtectedHandlers(bot);
    
    console.log('[BOT] Все защищенные обработчики зарегистрированы автоматически');
  } catch (error) {
    console.error('[BOT] Ошибка инициализации обработчиков:', error);
  }
}

// Инициализируем обработчики
initializeHandlers();

// --- WEBHOOK SETUP ---
const app = express();
app.use(express.json());

const webhookPath = `/${BOT_TOKEN}`;
app.use(webhookPath, (req, res) => {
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
    
    // Запускаем планировщик автоотмены сделок
    startAutoCancelScheduler();
    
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