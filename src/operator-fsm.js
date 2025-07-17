import { Scenes } from 'telegraf';
import { isOperator } from './operator-utils.js';
import { mainInlineMenu } from './keyboards.js';
import { pool } from './config.js';
import { 
  getDeal, 
  updateDealStatus, 
  cancelDeal, 
  completeDeal, 
  getOperatorDeals, 
  getDealsStats,
  DEAL_STATUS 
} from './deals.pg.js';
import { 
  getPendingEarnings, 
  markEarningAsPaid, 
  getReferralEarningsStats 
} from './referral-earnings.pg.js';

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
          [{ text: '💰 Сделки', callback_data: 'operator_deals' }],
          [{ text: '👥 Пользователи', callback_data: 'operator_users' }],
          [{ text: '💸 Реферальные выплаты', callback_data: 'operator_earnings' }],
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
    
    // Получаем статистику сделок
    const dealsStats = await getDealsStats();
    
    const stats = `\n📊 Статистика:\n\n👥 Пользователи: ${userCount.rows[0].count}\n🆕 Новых сегодня: ${newUsersToday.rows[0].count}\n💳 Транзакций: ${transactionCount.rows[0].count}\n🚫 Заблокированных: ${blockedUsers.rows[0].count}\n\n💰 Сделки:\n📈 Всего сделок: ${dealsStats.total_deals}\n✅ Завершённых: ${dealsStats.completed_deals}\n❌ Отменённых: ${dealsStats.cancelled_deals}\n🔄 Активных: ${dealsStats.active_deals}\n💵 Общий объём: ${dealsStats.total_volume || 0} RUB`;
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
    // Отправка инструкций по оплате для сделки
    if (ctx.scene.session.sendingInstructions && ctx.scene.session.dealId) {
      const dealId = ctx.scene.session.dealId;
      const instructions = ctx.message.text;
      
      try {
        // Обновляем сделку с инструкциями
        await updateDealStatus(dealId, DEAL_STATUS.OPEN, {
          operator_id: ctx.from.id,
          payment_instructions: instructions
        });
        
        // Получаем информацию о сделке
        const deal = await getDeal(dealId);
        
        // Отправляем инструкции клиенту
        await ctx.telegram.sendMessage(
          deal.user_id,
          `📝 Инструкции по оплате для сделки #${dealId}:\n\n${instructions}\n\n` +
          `💰 Сумма к оплате: ${deal.fiat_amount} RUB\n` +
          `💎 Вы получите: ${deal.crypto_amount} ${deal.currency}`,
          {
            reply_markup: {
              inline_keyboard: [
                [
                  {
                    text: '✅ Я оплатил',
                    callback_data: 'deal_user_paid'
                  }
                ],
                [
                  {
                    text: '❌ Отменить сделку',
                    callback_data: 'deal_user_cancel'
                  }
                ]
              ]
            }
          }
        );
        
        await ctx.reply(`✅ Инструкции отправлены клиенту для сделки #${dealId}`);
        await ctx.scene.leave();
        await ctx.reply('🏠 Главное меню.', mainInlineMenu());
        
      } catch (e) {
        console.error('[FSM] Ошибка отправки инструкций:', e);
        await ctx.reply('❌ Ошибка отправки инструкций.');
      }
      
      delete ctx.scene.session.sendingInstructions;
      delete ctx.scene.session.dealId;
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
    // Если есть replyDealId, отправлять сообщение клиенту этой сделки
    if (ctx.scene.session.sendingMessage && ctx.scene.session.replyDealId) {
      const dealId = ctx.scene.session.replyDealId;
      try {
        const deal = await getDeal(dealId);
        if (!deal) {
          await ctx.reply('Сделка не найдена.');
        } else {
          await ctx.telegram.sendMessage(deal.user_id, `📢 Сообщение от оператора по сделке #${dealId}:\n\n${ctx.message.text}`);
          await ctx.reply(`✅ Сообщение отправлено пользователю ${deal.user_id} по сделке #${dealId}`);
        }
      } catch (e) {
        await ctx.reply('❌ Ошибка отправки сообщения.');
      }
      delete ctx.scene.session.sendingMessage;
      delete ctx.scene.session.replyDealId;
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

// Список сделок оператора с пагинацией
operatorScene.action(/^operator_deals(_page_(\d+))?$/, async (ctx) => {
  const operatorId = ctx.from.id;
  const pageSize = 3;
  const pageMatch = ctx.match && ctx.match[2];
  const page = pageMatch ? parseInt(pageMatch) : 1;
  try {
    const deals = await getOperatorDeals(operatorId);
    if (deals.length === 0) {
      await ctx.answerCbQuery();
      await ctx.reply('У вас пока нет сделок.');
      return;
    }
    // Сортировка по дате создания (старые сверху, свежие снизу)
    deals.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    const totalPages = Math.ceil(deals.length / pageSize);
    const start = (page - 1) * pageSize;
    const end = start + pageSize;
    const pageDeals = deals.slice(start, end);
    let text = `💰 Ваши сделки (стр. ${page}/${totalPages}):\n\n`;
    const inline_keyboard = [];
    pageDeals.forEach((deal, i) => {
      const statusEmoji = {
        'STATUS_NEW': '🆕',
        'STATUS_OPEN': '🔄',
        'STATUS_USER_CONFIRM_PAYMENT': '💰',
        'STATUS_SUCCESS': '✅',
        'STATUS_OPERATOR_CANCEL_PAYMENT': '❌',
        'STATUS_USER_CANCEL_PAYMENT': '❌',
        'STATUS_PENDING_CHECK': '⏰'
      }[deal.status] || '❓';
      text += `${i + 1 + start}. ${statusEmoji} Сделка #${deal.id}\n`;
      text += `   ${deal.currency}: ${deal.crypto_amount}\n`;
      text += `   RUB: ${deal.fiat_amount}\n`;
      text += `   Статус: ${deal.status}\n`;
      text += `   Дата: ${new Date(deal.created_at).toLocaleDateString('ru-RU')}\n`;
      // Кнопки для каждой сделки
      inline_keyboard.push([
        { text: '✉️ Ответить', callback_data: `reply_deal_${deal.id}` },
        { text: '❌ Отмена', callback_data: `cancel_reply_deal_${deal.id}` }
      ]);
    });
    // Кнопки пагинации
    const navRow = [];
    if (page > 1) navRow.push({ text: '⬅️ Назад', callback_data: `operator_deals_page_${page - 1}` });
    if (page < totalPages) navRow.push({ text: 'Вперёд ➡️', callback_data: `operator_deals_page_${page + 1}` });
    if (navRow.length) inline_keyboard.push(navRow);
    await ctx.answerCbQuery();
    if (ctx.updateType === 'callback_query' && ctx.callbackQuery.message) {
      await ctx.editMessageText(text, { reply_markup: { inline_keyboard } });
    } else {
      await ctx.reply(text, { reply_markup: { inline_keyboard } });
    }
  } catch (e) {
    console.error('[FSM] Ошибка получения сделок:', e);
    await ctx.reply('Ошибка получения сделок.');
  }
});

// Обработка reply/cancel для сделки
operatorScene.action(/^reply_deal_(\d+)$/, async (ctx) => {
  const dealId = ctx.match[1];
  ctx.scene.session.replyDealId = dealId;
  ctx.scene.session.sendingMessage = true;
  await ctx.answerCbQuery();
  await ctx.reply(`Введите сообщение для клиента по сделке #${dealId}:`);
});
operatorScene.action(/^cancel_reply_deal_(\d+)$/, async (ctx) => {
  const dealId = ctx.match[1];
  if (ctx.scene.session.replyDealId === dealId) {
    delete ctx.scene.session.replyDealId;
    delete ctx.scene.session.sendingMessage;
  }
  await ctx.answerCbQuery('Режим ответа отменён');
  await ctx.reply(`Режим ответа для сделки #${dealId} отменён.`);
});

// Реферальные выплаты
operatorScene.action('operator_earnings', async (ctx) => {
  try {
    const pendingEarnings = await getPendingEarnings(20);
    
    if (pendingEarnings.length === 0) {
      await ctx.answerCbQuery();
      await ctx.reply('💸 Нет ожидающих выплат реферальных начислений.');
      return;
    }
    
    let text = '💸 Ожидающие реферальные выплаты:\n\n';
    let totalAmount = 0;
    
    pendingEarnings.forEach((earning, i) => {
      totalAmount += parseFloat(earning.commission_amount);
      text += `${i + 1}. @${earning.username || 'unknown'} (ID: ${earning.referrer_id})\n`;
      text += `   💰 ${earning.commission_amount} RUB за сделку #${earning.deal_id}\n`;
      text += `   📅 ${new Date(earning.created_at).toLocaleDateString('ru-RU')}\n`;
      text += `   🔗 /pay_earning_${earning.id}\n\n`;
    });
    
    text += `\n💰 Общая сумма к выплате: ${totalAmount.toFixed(2)} RUB`;
    
    await ctx.answerCbQuery();
    await ctx.reply(text);
  } catch (e) {
    console.error('[FSM] Ошибка получения реферальных выплат:', e);
    await ctx.reply('Ошибка получения реферальных выплат.');
  }
});

// Отправка инструкций по оплате
operatorScene.action(/^deal_send_instructions_(\d+)$/, async (ctx) => {
  const dealId = parseInt(ctx.match[1]);
  ctx.scene.session.sendingInstructions = true;
  ctx.scene.session.dealId = dealId;
  await ctx.answerCbQuery();
  await ctx.reply('Введите инструкции по оплате для клиента:');
});

// Завершение сделки оператором
operatorScene.action(/^deal_complete_(\d+)$/, async (ctx) => {
  const dealId = parseInt(ctx.match[1]);
  const operatorId = ctx.from.id;
  
  try {
    const deal = await getDeal(dealId);
    if (!deal) {
      await ctx.answerCbQuery();
      await ctx.reply('Сделка не найдена.');
      return;
    }
    
    // Завершаем сделку
    await completeDeal(dealId, 'https://blockchain.info/tx/example'); // Здесь будет реальная ссылка на транзакцию
    
    // Уведомляем клиента
    await ctx.telegram.sendMessage(
      deal.user_id,
      `✅ Сделка #${dealId} завершена!\n\n` +
      `💰 Ваша криптовалюта отправлена на кошелек.\n` +
      `🔗 Ссылка на транзакцию: https://blockchain.info/tx/example\n\n` +
      `Спасибо за использование нашего сервиса!`
    );
    
    await ctx.answerCbQuery();
    await ctx.editMessageText(`✅ Сделка #${dealId} успешно завершена!`);
    
  } catch (e) {
    console.error('[FSM] Ошибка завершения сделки:', e);
    await ctx.answerCbQuery();
    await ctx.reply('Ошибка завершения сделки.');
  }
});

// Отмена сделки оператором
operatorScene.action(/^deal_operator_cancel_(\d+)$/, async (ctx) => {
  const dealId = parseInt(ctx.match[1]);
  const operatorId = ctx.from.id;
  
  try {
    const deal = await getDeal(dealId);
    if (!deal) {
      await ctx.answerCbQuery();
      await ctx.reply('Сделка не найдена.');
      return;
    }
    
    // Отменяем сделку
    await cancelDeal(dealId, 'operator', 'Отменено оператором');
    
    // Уведомляем клиента
    await ctx.telegram.sendMessage(
      deal.user_id,
      `❌ Сделка #${dealId} отменена оператором.\n\n` +
      `Если у вас есть вопросы, обратитесь в поддержку.`
    );
    
    await ctx.answerCbQuery();
    await ctx.editMessageText(`❌ Сделка #${dealId} отменена.`);
    
  } catch (e) {
    console.error('[FSM] Ошибка отмены сделки:', e);
    await ctx.answerCbQuery();
    await ctx.reply('Ошибка отмены сделки.');
  }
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