import { Scenes } from 'telegraf';
import { mainInlineMenu } from '../keyboards.js';
import analytics from '../analytics.js';
import { 
  getDeal, 
  cancelDeal, 
  updateDealStatus,
  getUserDeals,
  DEAL_STATUS 
} from '../deals.pg.js';

export const userDealsScene = new Scenes.BaseScene('user_deals');

// Вход в сцену пользователя
userDealsScene.enter(async (ctx) => {
  const userId = ctx.from.id;
  const username = ctx.from.username;
  
  // Отслеживаем вход в сцену сделок пользователя
  analytics.trackUserEventWithDetails('user_deals_entered', userId, username, {
    action_type: 'view_deals',
    step: 'enter'
  });
  
  await ctx.reply(
    '💰 Ваши сделки',
    {
      reply_markup: {
        inline_keyboard: [
          [{ text: '📋 Мои сделки', callback_data: 'user_deals_list' }],
          [{ text: '📊 Статистика', callback_data: 'user_deals_stats' }],
          [{ text: '🏠 Главное меню', callback_data: 'main_menu' }],
        ]
      }
    }
  );
});

// Список сделок пользователя с пагинацией
userDealsScene.action(/^user_deals_list(_page_(\d+))?$/, async (ctx) => {
  const userId = ctx.from.id;
  const username = ctx.from.username;
  const pageSize = 1;
  const pageMatch = ctx.match && ctx.match[2];
  const page = pageMatch ? parseInt(pageMatch) : 1;
  
  try {
    const deals = await getUserDeals(userId, 50); // Получаем больше сделок для пагинации
    
    if (deals.length === 0) {
      await ctx.answerCbQuery();
      await ctx.reply('У вас пока нет сделок. Создайте первую сделку через кнопку "Купить BTC" в главном меню.');
      return;
    }
    
    // Сортировка по дате создания (новые сверху)
    deals.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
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
      
      const statusText = {
        'STATUS_NEW': 'Новая',
        'STATUS_OPEN': 'Ожидает оплаты',
        'STATUS_USER_CONFIRM_PAYMENT': 'Ожидает проверки',
        'STATUS_SUCCESS': 'Завершена',
        'STATUS_OPERATOR_CANCEL_PAYMENT': 'Отменена оператором',
        'STATUS_USER_CANCEL_PAYMENT': 'Отменена вами',
        'STATUS_PENDING_CHECK': 'Ожидает проверки'
      }[deal.status] || 'Неизвестный статус';
      
      text += `${i + 1 + start}. ${statusEmoji} Сделка #${deal.id}\n`;
      text += `   ${deal.currency}: ${deal.crypto_amount}\n`;
      text += `   RUB: ${deal.fiat_amount}\n`;
      text += `   Статус: ${statusText}\n`;
      text += `   Дата: ${new Date(deal.created_at).toLocaleDateString('ru-RU')}\n\n`;
      
      // Кнопки для каждой сделки в зависимости от статуса
      const dealButtons = [];
      
      // Кнопка "Просмотр" всегда доступна
      dealButtons.push({ text: '👁️ Просмотр', callback_data: `user_deal_view_${deal.id}` });
      
      // Кнопки в зависимости от статуса
      switch (deal.status) {
        case 'STATUS_OPEN':
          // Открытая сделка - можно подтвердить оплату или отменить
          dealButtons.push({ text: '✅ Оплатил', callback_data: `user_deal_paid_${deal.id}` });
          dealButtons.push({ text: '❌ Отменить', callback_data: `user_deal_cancel_${deal.id}` });
          break;
          
        case 'STATUS_USER_CONFIRM_PAYMENT':
        case 'STATUS_PENDING_CHECK':
          // Ожидает проверки - можно только отменить
          dealButtons.push({ text: '❌ Отменить', callback_data: `user_deal_cancel_${deal.id}` });
          break;
          
        case 'STATUS_SUCCESS':
          // Завершённая сделка - только просмотр
          dealButtons.push({ text: '✅ Завершена', callback_data: `user_deal_view_${deal.id}` });
          break;
          
        case 'STATUS_OPERATOR_CANCEL_PAYMENT':
        case 'STATUS_USER_CANCEL_PAYMENT':
          // Отменённая сделка - только просмотр
          dealButtons.push({ text: '❌ Отменена', callback_data: `user_deal_view_${deal.id}` });
          break;
      }
      
      inline_keyboard.push(dealButtons);
    });
    
    // Кнопки пагинации
    const navRow = [];
    if (page > 1) navRow.push({ text: '⬅️ Назад', callback_data: `user_deals_list_page_${page - 1}` });
    if (page < totalPages) navRow.push({ text: 'Вперёд ➡️', callback_data: `user_deals_list_page_${page + 1}` });
    if (navRow.length) inline_keyboard.push(navRow);
    
    // Кнопка возврата
    inline_keyboard.push([{ text: '🔙 Назад', callback_data: 'user_deals_back' }]);
    
    await ctx.answerCbQuery();
    if (ctx.updateType === 'callback_query' && ctx.callbackQuery.message) {
      await ctx.editMessageText(text, { reply_markup: { inline_keyboard } });
    } else {
      await ctx.reply(text, { reply_markup: { inline_keyboard } });
    }
    
  } catch (e) {
    console.error('[user-deals] Ошибка получения сделок:', e);
    await ctx.answerCbQuery();
    await ctx.reply('Ошибка получения сделок.');
  }
});

// Статистика сделок пользователя
userDealsScene.action('user_deals_stats', async (ctx) => {
  const userId = ctx.from.id;
  const username = ctx.from.username;
  
  try {
    const deals = await getUserDeals(userId, 100);
    
    if (deals.length === 0) {
      await ctx.answerCbQuery();
      await ctx.reply('У вас пока нет сделок.');
      return;
    }
    
    // Подсчитываем статистику
    const stats = {
      total: deals.length,
      completed: deals.filter(d => d.status === 'STATUS_SUCCESS').length,
      cancelled: deals.filter(d => d.status.includes('CANCEL')).length,
      active: deals.filter(d => ['STATUS_NEW', 'STATUS_OPEN', 'STATUS_USER_CONFIRM_PAYMENT', 'STATUS_PENDING_CHECK'].includes(d.status)).length,
      totalVolume: deals.filter(d => d.status === 'STATUS_SUCCESS').reduce((sum, d) => sum + parseFloat(d.fiat_amount), 0)
    };
    
    let text = '📊 Статистика ваших сделок:\n\n';
    text += `📈 Всего сделок: ${stats.total}\n`;
    text += `✅ Завершённых: ${stats.completed}\n`;
    text += `❌ Отменённых: ${stats.cancelled}\n`;
    text += `🔄 Активных: ${stats.active}\n`;
    text += `💵 Общий объём: ${stats.totalVolume.toFixed(2)} RUB\n\n`;
    
    // Процент успешных сделок
    const successRate = stats.total > 0 ? ((stats.completed / stats.total) * 100).toFixed(1) : 0;
    text += `📊 Процент успешных сделок: ${successRate}%`;
    
    await ctx.answerCbQuery();
    await ctx.reply(text, {
      reply_markup: {
        inline_keyboard: [
          [{ text: '🔙 Назад', callback_data: 'user_deals_back' }]
        ]
      }
    });
    
  } catch (e) {
    console.error('[user-deals] Ошибка получения статистики:', e);
    await ctx.answerCbQuery();
    await ctx.reply('Ошибка получения статистики.');
  }
});

// Просмотр деталей сделки
userDealsScene.action(/^user_deal_view_(\d+)$/, async (ctx) => {
  const dealId = parseInt(ctx.match[1]);
  const userId = ctx.from.id;
  const username = ctx.from.username;
  
  try {
    const deal = await getDeal(dealId);
    if (!deal) {
      await ctx.answerCbQuery();
      await ctx.reply('Сделка не найдена.');
      return;
    }
    
    // Проверяем, что сделка принадлежит пользователю
    if (parseInt(deal.user_id) !== parseInt(userId)) {
      await ctx.answerCbQuery();
      await ctx.reply('❌ У вас нет доступа к этой сделке.');
      return;
    }
    
    const statusText = {
      'STATUS_NEW': '🆕 Новая',
      'STATUS_OPEN': '🔄 Ожидает оплаты',
      'STATUS_USER_CONFIRM_PAYMENT': '💰 Ожидает проверки',
      'STATUS_SUCCESS': '✅ Завершена',
      'STATUS_OPERATOR_CANCEL_PAYMENT': '❌ Отменена оператором',
      'STATUS_USER_CANCEL_PAYMENT': '❌ Отменена вами',
      'STATUS_PENDING_CHECK': '⏰ Ожидает проверки'
    }[deal.status] || '❓ Неизвестный статус';
    
    let details = `📋 Детали сделки #${dealId}\n\n`;
    details += `💰 Валюта: ${deal.currency}\n`;
    details += `💎 Сумма: ${deal.crypto_amount} ${deal.currency}\n`;
    details += `💵 Сумма в RUB: ${deal.fiat_amount} RUB\n`;
    details += `👛 Кошелек: ${deal.wallet_address}\n`;
    details += `📊 Статус: ${statusText}\n`;
    details += `📅 Создана: ${new Date(deal.created_at).toLocaleString('ru-RU')}\n`;
    
    if (deal.updated_at && deal.updated_at !== deal.created_at) {
      details += `🔄 Обновлена: ${new Date(deal.updated_at).toLocaleString('ru-RU')}\n`;
    }
    
    if (deal.cancelled_at) {
      details += `❌ Отменена: ${new Date(deal.cancelled_at).toLocaleString('ru-RU')}\n`;
      if (deal.cancelled_reason) {
        details += `📝 Причина: ${deal.cancelled_reason}\n`;
      }
    }
    
    if (deal.payment_instructions) {
      details += `\n📝 Инструкции по оплате:\n${deal.payment_instructions}\n`;
    }
    
    if (deal.transaction_url) {
      details += `\n🔗 Ссылка на транзакцию: ${deal.transaction_url}\n`;
    }
    
    // Кнопки в зависимости от статуса
    const inline_keyboard = [];
    
    switch (deal.status) {
      case 'STATUS_OPEN':
        inline_keyboard.push([
          { text: '✅ Я оплатил', callback_data: `user_deal_paid_${dealId}` },
          { text: '❌ Отменить', callback_data: `user_deal_cancel_${dealId}` }
        ]);
        break;
        
      case 'STATUS_USER_CONFIRM_PAYMENT':
      case 'STATUS_PENDING_CHECK':
        inline_keyboard.push([
          { text: '❌ Отменить', callback_data: `user_deal_cancel_${dealId}` }
        ]);
        break;
    }
    
    inline_keyboard.push([{ text: '🔙 Назад к сделкам', callback_data: 'user_deals_list' }]);
    
    await ctx.answerCbQuery();
    await ctx.reply(details, {
      reply_markup: { inline_keyboard }
    });
    
  } catch (e) {
    console.error('[user-deals] Ошибка просмотра сделки:', e);
    await ctx.answerCbQuery();
    await ctx.reply('Ошибка получения деталей сделки.');
  }
});

// Подтверждение оплаты пользователем
userDealsScene.action(/^user_deal_paid_(\d+)$/, async (ctx) => {
  const dealId = parseInt(ctx.match[1]);
  const userId = ctx.from.id;
  const username = ctx.from.username;
  
  try {
    const deal = await getDeal(dealId);
    if (!deal) {
      await ctx.answerCbQuery();
      await ctx.reply('Сделка не найдена.');
      return;
    }
    
    // Проверяем, что сделка принадлежит пользователю
    if (parseInt(deal.user_id) !== parseInt(userId)) {
      await ctx.answerCbQuery();
      await ctx.reply('❌ У вас нет доступа к этой сделке.');
      return;
    }
    
    // Проверяем, что сделка в правильном статусе
    if (deal.status !== 'STATUS_OPEN') {
      await ctx.answerCbQuery();
      await ctx.reply('❌ Сделка не может быть оплачена в текущем статусе.');
      return;
    }
    
    // Обновляем статус сделки
    await updateDealStatus(dealId, DEAL_STATUS.USER_CONFIRM_PAYMENT);
    
    // Отслеживаем подтверждение оплаты
    analytics.trackUserEventWithDetails('user_deal_payment_confirmed', userId, username, {
      deal_id: dealId,
      currency: deal.currency,
      amount: deal.crypto_amount,
      total_rub: deal.fiat_amount
    });
    
    await ctx.answerCbQuery();
    await ctx.reply(
      `✅ Оплата подтверждена!\n\n` +
      `Сделка #${dealId} переведена в статус "Ожидает проверки".\n` +
      `Оператор проверит оплату и завершит сделку.\n\n` +
      `⏰ Время ожидания: до 15 минут`,
      {
        reply_markup: {
          inline_keyboard: [
            [{ text: '🔙 Назад к сделкам', callback_data: 'user_deals_list' }]
          ]
        }
      }
    );
    
  } catch (e) {
    console.error('[user-deals] Ошибка подтверждения оплаты:', e);
    await ctx.answerCbQuery();
    await ctx.reply('Ошибка подтверждения оплаты.');
  }
});

// Отмена сделки пользователем
userDealsScene.action(/^user_deal_cancel_(\d+)$/, async (ctx) => {
  const dealId = parseInt(ctx.match[1]);
  const userId = ctx.from.id;
  const username = ctx.from.username;
  
  try {
    const deal = await getDeal(dealId);
    if (!deal) {
      await ctx.answerCbQuery();
      await ctx.reply('Сделка не найдена.');
      return;
    }
    
    // Проверяем, что сделка принадлежит пользователю
    if (parseInt(deal.user_id) !== parseInt(userId)) {
      await ctx.answerCbQuery();
      await ctx.reply('❌ У вас нет доступа к этой сделке.');
      return;
    }
    
    // Проверяем, что сделка может быть отменена
    const cancellableStatuses = ['STATUS_NEW', 'STATUS_OPEN', 'STATUS_USER_CONFIRM_PAYMENT', 'STATUS_PENDING_CHECK'];
    if (!cancellableStatuses.includes(deal.status)) {
      await ctx.answerCbQuery();
      await ctx.reply('❌ Сделка не может быть отменена в текущем статусе.');
      return;
    }
    
    // Отменяем сделку
    await cancelDeal(dealId, 'user', 'Отменено пользователем');
    
    // Отслеживаем отмену сделки
    analytics.trackUserEventWithDetails('user_deal_cancelled', userId, username, {
      deal_id: dealId,
      currency: deal.currency,
      amount: deal.crypto_amount,
      total_rub: deal.fiat_amount,
      reason: 'user_cancelled'
    });
    
    await ctx.answerCbQuery();
    await ctx.reply(
      `❌ Сделка #${dealId} отменена.\n\n` +
      `Если у вас есть вопросы, обратитесь в поддержку.`,
      {
        reply_markup: {
          inline_keyboard: [
            [{ text: '🔙 Назад к сделкам', callback_data: 'user_deals_list' }]
          ]
        }
      }
    );
    
  } catch (e) {
    console.error('[user-deals] Ошибка отмены сделки:', e);
    await ctx.answerCbQuery();
    await ctx.reply('Ошибка отмены сделки.');
  }
});

// Возврат в главное меню сделок
userDealsScene.action('user_deals_back', async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.scene.leave();
  await ctx.scene.enter('user_deals');
});

// Возврат в главное меню
userDealsScene.action('main_menu', async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.scene.leave();
  const isAdmin = ctx.from.id === 161693997;
  const isOp = isOperator(ctx) || isAdmin;
  await ctx.reply('🏠 Главное меню', mainInlineMenu(), mainReplyMenu(isOp, isAdmin));
});

// Обработка текстовых сообщений
userDealsScene.on('text', async (ctx) => {
  const text = ctx.message.text;
  
  // Глобальный выход по reply-кнопкам
  if (text === '🏠 Главное меню') {
    await ctx.scene.leave();
    const isAdmin = ctx.from.id === 161693997;
    const isOp = isOperator(ctx) || isAdmin;
    await ctx.reply('🏠 Главное меню', mainInlineMenu(), mainReplyMenu(isOp, isAdmin));
    return;
  }
  
  // Обработка других текстовых сообщений
  await ctx.reply('Используйте кнопки для навигации по вашим сделкам.');
});

// Очистка сессии при выходе
userDealsScene.leave(async (ctx) => {
  // Очищаем сессию если нужно
}); 