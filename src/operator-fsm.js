import { Scenes } from 'telegraf';
import { isOperator } from './operator-utils.js';
import { mainInlineMenu } from './keyboards.js';
import { pool } from './config.js';

/**
 * FSM оператора для панели управления
 * Поддержка: статистика, блокировка/разблокировка, рассылка, отправка сообщений
 * Используйте: import { operatorScene } from './operator-fsm.js';
 * и добавьте в Stage: new Scenes.Stage([buyScene, operatorScene])
 */

export const operatorScene = new Scenes.BaseScene('operator');

// Вход в сцену оператора
operatorScene.enter(async (ctx) => {
  console.log('[FSM] enter, pool:', !!ctx.scene.state.pool, 'user:', ctx.from?.id, 'username:', ctx.from?.username);
  if (!isOperator(ctx)) {
    await ctx.reply('❌ У вас нет прав оператора');
    return ctx.scene.leave();
  }
  await ctx.reply(
    '👨‍💼 Панель оператора',
    {
      reply_markup: {
        inline_keyboard: [
          [{ text: '📊 Статистика', callback_data: 'operator_stats' }],
          [{ text: '👥 Пользователи', callback_data: 'operator_users' }],
          [{ text: '🔒 Блокировка пользователя', callback_data: 'operator_block' }],
          [{ text: '🔓 Разблокировка пользователя', callback_data: 'operator_unblock' }],
          [{ text: '📝 Отправить сообщение', callback_data: 'operator_message' }],
        ]
      }
    }
  );
});

// Статистика
operatorScene.action('operator_stats', async (ctx) => {
  const poolToUse = ctx.scene.state.pool || pool;
  console.log('[FSM] operator_stats, pool:', !!poolToUse, 'user:', ctx.from?.id, 'username:', ctx.from?.username);
  try {
    if (!poolToUse) {
      await ctx.reply('❌ Ошибка: соединение с базой не установлено. Попробуйте выйти и зайти снова.');
      await ctx.scene.leave();
      await ctx.reply('🏠 Главное меню.', mainInlineMenu());
      return;
    }
    const client = await poolToUse.connect();
    const userCount = await client.query('SELECT COUNT(*) FROM users');
    const newUsersToday = await client.query('SELECT COUNT(*) FROM users WHERE first_seen >= CURRENT_DATE');
    const transactionCount = await client.query('SELECT COUNT(*) FROM transactions');
    const blockedUsers = await client.query('SELECT COUNT(*) FROM users WHERE is_blocked = true');
    client.release();
    const stats = `\n📊 Статистика:\n\n👥 Пользователи: ${userCount.rows[0].count}\n🆕 Новых сегодня: ${newUsersToday.rows[0].count}\n💳 Транзакций: ${transactionCount.rows[0].count}\n🚫 Заблокированных: ${blockedUsers.rows[0].count}`;
    await ctx.answerCbQuery();
    await ctx.reply(stats);
  } catch (e) {
    console.error('[FSM] Ошибка статистики:', {
      error: e.message,
      stack: e.stack,
      user_id: ctx.from?.id,
      username: ctx.from?.username,
      action: 'operator_stats'
    });
    await ctx.scene.leave();
    await ctx.reply('Произошла ошибка, вы возвращены в главное меню.', mainInlineMenu());
  }
});

// Список пользователей (последние 10)
operatorScene.action('operator_users', async (ctx) => {
  const poolToUse = ctx.scene.state.pool || pool;
  console.log('[FSM] operator_users, pool:', !!poolToUse, 'user:', ctx.from?.id, 'username:', ctx.from?.username);
  try {
    if (!poolToUse) {
      await ctx.reply('❌ Ошибка: соединение с базой не установлено. Попробуйте выйти и зайти снова.');
      await ctx.scene.leave();
      await ctx.reply('🏠 Главное меню.', mainInlineMenu());
      return;
    }
    const client = await poolToUse.connect();
    const users = await client.query('SELECT telegram_id, username, first_name, first_seen, is_blocked FROM users ORDER BY first_seen DESC LIMIT 10');
    client.release();
    let text = '👥 Последние 10 пользователей:\n\n';
    users.rows.forEach((u, i) => {
      text += `${i + 1}. ${u.is_blocked ? '🚫' : '✅'} @${u.username || '-'} (ID: ${u.telegram_id})\n   ${u.first_name || ''} | ${new Date(u.first_seen).toLocaleDateString('ru-RU')}\n`;
    });
    await ctx.answerCbQuery();
    await ctx.reply(text);
  } catch (e) {
    console.error('[FSM] Ошибка пользователей:', {
      error: e.message,
      stack: e.stack,
      user_id: ctx.from?.id,
      username: ctx.from?.username,
      action: 'operator_users'
    });
    await ctx.scene.leave();
    await ctx.reply('Произошла ошибка, вы возвращены в главное меню.', mainInlineMenu());
  }
});

// Блокировка пользователя
operatorScene.action('operator_block', async (ctx) => {
  ctx.scene.session.blockingUser = true;
  await ctx.answerCbQuery();
  await ctx.reply('🔒 Введите ID пользователя для блокировки:');
});

// Разблокировка пользователя
operatorScene.action('operator_unblock', async (ctx) => {
  ctx.scene.session.unblockingUser = true;
  await ctx.answerCbQuery();
  await ctx.reply('🔓 Введите ID пользователя для разблокировки:');
});

// Отправка сообщения пользователю
operatorScene.action('operator_message', async (ctx) => {
  ctx.scene.session.sendingMessage = true;
  await ctx.answerCbQuery();
  await ctx.reply('📝 Введите ID пользователя и сообщение в формате:\nID: сообщение');
});

// Обработка текстовых сообщений
operatorScene.on('text', async (ctx) => {
  const poolToUse = ctx.scene.state.pool || pool;
  console.log('[FSM] on_text, pool:', !!poolToUse, 'user:', ctx.from?.id, 'username:', ctx.from?.username);
  try {
    const text = ctx.message.text;
    // Глобальный выход по reply-кнопкам
    if (text === '🏠 Главное меню') {
      await ctx.scene.leave();
      await ctx.reply('🏠 Главное меню', mainInlineMenu());
      return;
    }
    if (text === '👨‍💼 Панель управления') {
      await ctx.scene.leave();
      await ctx.scene.enter('operator', { pool: poolToUse });
      return;
    }
    if ((ctx.scene.session.blockingUser || ctx.scene.session.unblockingUser) && !poolToUse) {
      await ctx.reply('❌ Ошибка: соединение с базой не установлено. Попробуйте выйти и зайти снова.');
      delete ctx.scene.session.blockingUser;
      delete ctx.scene.session.unblockingUser;
      await ctx.scene.leave();
      await ctx.reply('🏠 Главное меню.', mainInlineMenu());
      return;
    }
    // Блокировка
    if (ctx.scene.session.blockingUser) {
      const userId = parseInt(text);
      if (isNaN(userId)) {
        await ctx.reply('❌ Неверный ID пользователя. Попробуйте снова:');
        return;
      }
      try {
        const client = await poolToUse.connect();
        await client.query('UPDATE users SET is_blocked = true WHERE telegram_id = $1', [userId]);
        client.release();
        await ctx.reply(`✅ Пользователь ${userId} заблокирован`);
        await ctx.scene.leave();
        await ctx.reply('🏠 Главное меню.', mainInlineMenu());
      } catch (e) {
        console.error('[FSM] Ошибка блокировки:', {
          error: e.message,
          stack: e.stack,
          user_id: ctx.from?.id,
          username: ctx.from?.username,
          action: 'operator_block'
        });
        await ctx.reply('❌ Ошибка блокировки');
      }
      delete ctx.scene.session.blockingUser;
      return;
    }
    // Разблокировка
    if (ctx.scene.session.unblockingUser) {
      const userId = parseInt(text);
      if (isNaN(userId)) {
        await ctx.reply('❌ Неверный ID пользователя. Попробуйте снова:');
        return;
      }
      try {
        const client = await poolToUse.connect();
        await client.query('UPDATE users SET is_blocked = false WHERE telegram_id = $1', [userId]);
        client.release();
        await ctx.reply(`✅ Пользователь ${userId} разблокирован`);
        await ctx.scene.leave();
        await ctx.reply('🏠 Главное меню.', mainInlineMenu());
      } catch (e) {
        console.error('[FSM] Ошибка разблокировки:', {
          error: e.message,
          stack: e.stack,
          user_id: ctx.from?.id,
          username: ctx.from?.username,
          action: 'operator_unblock'
        });
        await ctx.reply('❌ Ошибка разблокировки');
      }
      delete ctx.scene.session.unblockingUser;
      return;
    }
    // Отправка сообщения выбранному клиенту через contact_client
    if (ctx.scene.session.sendingMessage && ctx.scene.session.contactClientId) {
      const clientId = ctx.scene.session.contactClientId;
      const message = ctx.message.text;
      try {
        await ctx.telegram.sendMessage(clientId, `📢 Сообщение от оператора:\n\n${message}`);
        await ctx.reply(`✅ Сообщение отправлено пользователю ${clientId}`);
        await ctx.scene.leave();
        await ctx.reply('🏠 Главное меню.', mainInlineMenu());
      } catch (e) {
        await ctx.reply('❌ Ошибка отправки сообщения. Возможно, пользователь заблокировал бота');
      }
      delete ctx.scene.session.sendingMessage;
      delete ctx.scene.session.contactClientId;
      return;
    }
    // Старая логика: ручной ввод ID: сообщение
    if (ctx.scene.session.sendingMessage) {
      const match = text.match(/^(\d+):\s*(.+)$/);
      if (!match) {
        await ctx.reply('❌ Неверный формат. Используйте: ID: сообщение');
        await ctx.reply('Введите сообщение для клиента (ID: ...):');
        return;
      }
      const userId = parseInt(match[1]);
      const message = match[2];
      try {
        await ctx.telegram.sendMessage(userId, `📢 Сообщение от оператора:\n\n${message}`);
        await ctx.reply(`✅ Сообщение отправлено пользователю ${userId}`);
        await ctx.scene.leave();
        await ctx.reply('🏠 Главное меню.', mainInlineMenu());
      } catch (e) {
        await ctx.reply('❌ Ошибка отправки сообщения. Возможно, пользователь заблокировал бота');
      }
      delete ctx.scene.session.sendingMessage;
      return;
    }
  } catch (e) {
    console.error('[FSM] Ошибка on_text:', {
      error: e.message,
      stack: e.stack,
      user_id: ctx.from?.id,
      username: ctx.from?.username
    });
    await ctx.scene.leave();
    await ctx.reply('Произошла ошибка, вы возвращены в главное меню.', mainInlineMenu());
  }
});

// Обработка action для contact_client_XYZ
operatorScene.action(/^contact_client_(\d+)$/, async (ctx) => {
  const clientId = ctx.match[1];
  ctx.scene.session.contactClientId = clientId;
  ctx.scene.session.sendingMessage = true;
  await ctx.answerCbQuery();
  await ctx.reply(`Введите сообщение для клиента:`);
});

// Возврат в главное меню
operatorScene.action('main_menu', async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.scene.leave();
  await ctx.reply('🏠 Главное меню.');
});

// Очищаем сессию при выходе
operatorScene.leave(async (ctx) => {
  if (ctx.scene.session) {
    delete ctx.scene.session.blockingUser;
    delete ctx.scene.session.unblockingUser;
    delete ctx.scene.session.sendingMessage;
  }
});

// Для интеграции: перед входом в сцену operatorScene, делайте
// ctx.scene.state.pool = pool; // pool — это ваш экземпляр PG Pool 