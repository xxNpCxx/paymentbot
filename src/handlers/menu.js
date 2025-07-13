import { mainInlineMenu, operatorInlineKb, mainReplyMenu } from '../keyboards.js';
import { OPERATOR_USERNAME, OPERATOR_CHAT_ID, BOT_TOKEN, CURRENCIES, pool } from '../config.js';
import analytics from '../analytics.js';
import { addReferral, getReferralCount, getReferralLink } from '../referrals.pg.js';
import { getReferralEarnings, getReferralEarningsStats } from '../referral-earnings.pg.js';
import { getCryptoToUsdt } from '../crypto-utils.js';
import { isOperator, getOperatorChatId } from '../operator-utils.js';
import { getUserDeals } from '../deals.pg.js';

// Проверяем, что pool импортирован корректно
if (!pool) {
  console.error('[menu.js] pool не импортирован из config.js');
  throw new Error('pool is not defined - импорт из config.js не работает');
}

export function registerMenuHandlers(bot, stage) {
  bot.start(async (ctx) => {
    try { await ctx.deleteMessage(); } catch (e) {}
    
    // --- Реферальная система ---
    try {
      const userId = ctx.from.id;
      const username = ctx.from.username;
      const payload = ctx.startPayload || (ctx.message && ctx.message.text && ctx.message.text.split(' ')[1]);
      if (payload && !isNaN(Number(payload))) {
        const referrerId = Number(payload);
        if (referrerId !== userId) {
          const added = await addReferral(referrerId, userId);
          if (added) {
            console.log(`[referrals] Пользователь ${userId} пришёл по рефералу ${referrerId}`);
            // Уведомление рефереру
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
    
    // Отслеживаем начало сессии
    const userId = ctx.from.id;
    const username = ctx.from.username;
    analytics.trackSessionStart(userId, username);
    
    // Устанавливаем свойства пользователя в Mixpanel
    if (username) {
      // Если есть username, используем его как distinct_id
      analytics.setUserPropertiesWithUsername(userId, username, {
        username: username,
        has_username: true,
        first_seen: new Date().toISOString(),
        platform: 'telegram'
      });
    } else {
      // Если username нет, используем userId
      analytics.setUserProperties(userId, {
        username: null,
        has_username: false,
        first_seen: new Date().toISOString(),
        platform: 'telegram'
      });
    }
    
    // Сначала отправляем reply-клавиатуру для быстрого доступа
    await ctx.reply('Клавиатура активирована', mainReplyMenu(isOperator(ctx)));
    // Затем отправляем главное меню с inline-клавиатурой
    await ctx.reply('🏠 Главное меню', mainInlineMenu());
  });

  // --- Логика для /my_referrals и кнопок ---
  async function handleMyReferrals(ctx) {
    try {
      const userId = ctx.from.id;
      const count = await getReferralCount(userId);
      const botUsername = ctx.botInfo?.username || (ctx.telegram && ctx.telegram.botInfo && ctx.telegram.botInfo.username);
      const link = botUsername ? getReferralLink(botUsername, userId) : '—';
      await ctx.reply(`👥 Вы пригласили: ${count} чел.\nВаша реферальная ссылка:\n${link}`);
    } catch (err) {
      console.error('[referrals] Ошибка получения статистики:', err);
      await ctx.reply('Ошибка получения статистики рефералов. Попробуйте позже.');
    }
  }

  // --- Логика для /my_earnings и кнопок ---
  async function handleMyEarnings(ctx) {
    try {
      const userId = ctx.from.id;
      const username = ctx.from.username;
      const stats = await getReferralEarningsStats(userId);
      const earnings = await getReferralEarnings(userId, null, 10);
      
      // Отслеживаем просмотр начислений
      analytics.trackReferralEarningsViewed(userId, username, stats.total_earnings, stats.pending_amount || 0);
      
      let text = '💰 Ваши реферальные начисления:\n\n';
      text += `📊 Статистика:\n`;
      text += `• Всего начислений: ${stats.total_earnings}\n`;
      text += `• Ожидает выплаты: ${stats.pending_earnings}\n`;
      text += `• Выплачено: ${stats.paid_earnings}\n`;
      text += `• Сумма к выплате: ${stats.pending_amount || 0} RUB\n`;
      text += `• Общая сумма: ${stats.total_amount || 0} RUB\n\n`;
      
      if (earnings.length > 0) {
        text += `📋 Последние начисления:\n`;
        earnings.forEach((earning, i) => {
          const statusEmoji = {
            'PENDING': '⏳',
            'PAID': '✅',
            'CANCELLED': '❌'
          }[earning.status] || '❓';
          
          text += `${i + 1}. ${statusEmoji} ${earning.commission_amount} RUB\n`;
          text += `   Сделка #${earning.deal_id} | ${earning.currency}\n`;
          text += `   Дата: ${new Date(earning.created_at).toLocaleDateString('ru-RU')}\n\n`;
        });
      } else {
        text += `У вас пока нет начислений. Приглашайте друзей!`;
      }
      
      // Добавляем кнопку для запроса выплаты
      const keyboard = {
        inline_keyboard: []
      };
      
      if (stats.pending_amount && stats.pending_amount >= 100) {
        keyboard.inline_keyboard.push([
          { text: '💸 Запросить выплату', callback_data: 'request_withdrawal' }
        ]);
      }
      
      await ctx.reply(text, keyboard.inline_keyboard.length > 0 ? keyboard : undefined);
    } catch (err) {
      console.error('[earnings] Ошибка получения начислений:', err);
      await ctx.reply('Ошибка получения начислений. Попробуйте позже.');
    }
  }

  // Кнопка "Рефферальная система" (reply-клавиатура)
  bot.hears('Рефферальная система', async (ctx) => {
    if (ctx.scene) {
      await ctx.scene.leave();
    }
    await handleMyReferrals(ctx);
  });

  // Кнопка "Рефферальная система" (inline-клавиатура)
  bot.action('referral_system', async (ctx) => {
    await ctx.answerCbQuery();
    if (ctx.scene) {
      await ctx.scene.leave();
    }
    await ctx.telegram.sendChatAction(ctx.chat.id, 'typing');
    await handleMyReferrals(ctx);
  });

  // Кнопка "Мои начисления" (reply-клавиатура)
  bot.hears('Мои начисления', async (ctx) => {
    if (ctx.scene) {
      await ctx.scene.leave();
    }
    await handleMyEarnings(ctx);
  });

  // Кнопка "Мои начисления" (inline-клавиатура)
  bot.action('my_earnings', async (ctx) => {
    await ctx.answerCbQuery();
    if (ctx.scene) {
      await ctx.scene.leave();
    }
    await ctx.telegram.sendChatAction(ctx.chat.id, 'typing');
    await handleMyEarnings(ctx);
  });

  // Inline-кнопки покупки: переводим в новую FSM-сцену сделок
  bot.action(new RegExp(`^buy_(${Object.keys(CURRENCIES).join('|')})$`), async (ctx) => {
    const currency = ctx.match[1];
    const userId = ctx.from.id;
    const username = ctx.from.username;
    
    // Отслеживаем начало покупки
    analytics.trackPurchaseStart(userId, currency);
    analytics.trackButtonClickWithDetails(userId, username, `buy_${currency}`, {
      currency: currency,
      action_type: 'start_purchase'
    });
    
    await ctx.answerCbQuery();
    ctx.session.deal = { currency };
    await ctx.scene.enter('deal', { pool });
  });

  bot.action('support', async (ctx) => {
    const userId = ctx.from.id;
    const username = ctx.from.username;
    
    // Отслеживаем обращение в поддержку
    analytics.trackSupportRequest(userId);
    analytics.trackButtonClickWithDetails(userId, username, 'support', {
      action_type: 'contact_support'
    });
    
    await ctx.answerCbQuery();
    await ctx.reply('Связь с оператором:', operatorInlineKb());
  });

  bot.action('rules', async (ctx) => {
    const userId = ctx.from.id;
    const username = ctx.from.username;
    
    // Отслеживаем просмотр правил
    analytics.trackRulesView(userId);
    analytics.trackButtonClickWithDetails(userId, username, 'rules', {
      action_type: 'view_rules'
    });
    
    await ctx.answerCbQuery();
    await ctx.reply(`📌 Правила пользования обменным сервисом

🔒 1. Безопасность и законность
Запрещено использовать услуги обменника для незаконных переводов или мошеннических действий.
При подозрении в нарушении закона, клиент обязан предоставить удостоверяющие личность документы.

⚖️ 2. Право на отказ
Администрация обменника вправе отказать в выполнении заявки без объяснения причин. Это правило действует в отношении любого клиента.

🚫 3. Строгие запреты
Запрещается:
• переводы по номеру 900
• оплата через банкоматы и терминалы
• разбивка суммы на 2 и более перевода без согласования

🛡 4. Антифрод-система
Для борьбы с противоправной деятельностью используется автоматизированная система анализа транзакций и поведения пользователей, блокирующая подозрительные операции.

⚠️ 5. Отправка криптовалют
Мы используем сторонние ресурсы для отправки BTC, LTC. Не рекомендуем пополнять биржевые аккаунты — возможна блокировка из-за высокого AML.
Рекомендуемые кошельки: Electrum, Exodus, Ledger, Trust Wallet и др.
Обменник не несёт ответственности за последствия отправки на биржи.

📴 6. Контакт с получателем ЗАПРЕЩЁН
Категорически запрещено звонить или писать получателю перевода.
За нарушение — пожизненный бан во всех наших ботах.

⸻

🔔 Соблюдение правил — гарантия вашей безопасности и стабильной работы обменника.
📲 При вопросах — обращайтесь к оператору.`, { parse_mode: 'Markdown' });
  });

  bot.action('sell_btc', async (ctx) => {
    const userId = ctx.from.id;
    const username = ctx.from.username;
    
    // Отслеживаем заявку на продажу
    analytics.trackSellRequest(userId, 'BTC');
    analytics.trackButtonClickWithDetails(userId, username, 'sell_btc', {
      action_type: 'sell_request',
      currency: 'BTC'
    });
    
    await ctx.answerCbQuery();
    // Получаем ник пользователя для отправки оператору
    const userDisplayName = ctx.from?.username ? `@${ctx.from.username}` : (ctx.from?.id ? `tg://user?id=${ctx.from.id}` : 'неизвестно');
    // Получаем курс BTC к USDT
    let btcPrice = null;
    try {
      btcPrice = await getCryptoToUsdt('BTC');
    } catch {
      btcPrice = 'Ошибка получения курса';
    }
    // Формируем и отправляем заявку оператору
    const operatorUsername = OPERATOR_USERNAME ? OPERATOR_USERNAME.replace('@', '') : 'оператора';
    let sent = false;
    try {
      let operatorTarget;
      
      // Сначала пробуем использовать OPERATOR_CHAT_ID
      if (OPERATOR_CHAT_ID) {
        operatorTarget = OPERATOR_CHAT_ID;
        console.log(`✅ Используем OPERATOR_CHAT_ID: ${OPERATOR_CHAT_ID}`);
      } else {
        // Если нет chat_id, получаем его по username
        const operatorChatId = await getOperatorChatId(operatorUsername, BOT_TOKEN);
        
        if (operatorChatId) {
          operatorTarget = operatorChatId;
        } else if (operatorUsername && operatorUsername !== 'оператора') {
          // Если не удалось получить chat_id, используем username
          operatorTarget = `@${operatorUsername}`;
          console.log(`⚠️ Используем username @${operatorUsername} вместо chat_id`);
        } else {
          throw new Error('OPERATOR_USERNAME не настроен');
        }
      }
      
      await ctx.telegram.sendMessage(
        operatorTarget,
        `Заявка на продажу BTC!\nПользователь: ${userDisplayName}\nПользователь хочет купить биткойн у оператора.\nТекущий курс BTC: ${btcPrice} USDT`
      );
      sent = true;
    } catch (e) {
      console.warn('Не удалось отправить заявку оператору (sell_btc):', e.description || e.message);
    }
    if (!sent) { await ctx.reply('Не удалось отправить заявку оператору. Пожалуйста, свяжитесь с поддержкой или попробуйте позже.'); }
  });

  // Команда для получения chat_id оператора
  bot.command('getchatid', async (ctx) => {
    if (ctx.from.username === OPERATOR_USERNAME?.replace('@', '') || ctx.from.id.toString() === OPERATOR_CHAT_ID) {
      await ctx.reply(`Ваш chat_id: ${ctx.from.id}`, mainReplyMenu(isOperator(ctx)));
    } else {
      const operatorUsername = OPERATOR_USERNAME;
      if (operatorUsername && operatorUsername !== 'оператора') {
        const chatId = await getOperatorChatId(operatorUsername, BOT_TOKEN);
        if (chatId) {
          await ctx.reply(`Chat ID для @${operatorUsername.replace('@', '')}: ${chatId}`, mainReplyMenu(isOperator(ctx)));
        } else {
          await ctx.reply(`Не удалось получить chat_id для @${operatorUsername.replace('@', '')}`, mainReplyMenu(isOperator(ctx)));
        }
      } else {
        await ctx.reply('OPERATOR_USERNAME не настроен', mainReplyMenu(isOperator(ctx)));
      }
    }
  });

  // Команда /my_referrals
  bot.command('my_referrals', handleMyReferrals);
  
  // Команда для просмотра сделок пользователя
  bot.command('my_deals', async (ctx) => {
    const userId = ctx.from.id;
    try {
      const deals = await getUserDeals(userId, 5);
      if (deals.length === 0) {
        await ctx.reply('У вас пока нет сделок.');
        return;
      }
      
      let text = '💰 Ваши последние сделки:\n\n';
      deals.forEach((deal, i) => {
        const statusEmoji = {
          'STATUS_NEW': '🆕',
          'STATUS_OPEN': '🔄',
          'STATUS_USER_CONFIRM_PAYMENT': '💰',
          'STATUS_SUCCESS': '✅',
          'STATUS_OPERATOR_CANCEL_PAYMENT': '❌',
          'STATUS_USER_CANCEL_PAYMENT': '❌',
          'STATUS_PENDING_CHECK': '⏰'
        }[deal.status] || '❓';
        
        text += `${i + 1}. ${statusEmoji} Сделка #${deal.id}\n`;
        text += `   ${deal.currency}: ${deal.crypto_amount}\n`;
        text += `   RUB: ${deal.fiat_amount}\n`;
        text += `   Статус: ${deal.status}\n`;
        text += `   Дата: ${new Date(deal.created_at).toLocaleDateString('ru-RU')}\n\n`;
      });
      
      await ctx.reply(text);
    } catch (err) {
      console.error('[menu] Ошибка получения сделок пользователя:', err);
      await ctx.reply('Ошибка получения сделок. Попробуйте позже.');
    }
  });

  // Команда для просмотра реферальных начислений
  bot.command('my_earnings', async (ctx) => {
    const userId = ctx.from.id;
    try {
      const stats = await getReferralEarningsStats(userId);
      const earnings = await getReferralEarnings(userId, null, 10);
      
      let text = '💰 Ваши реферальные начисления:\n\n';
      text += `📊 Статистика:\n`;
      text += `• Всего начислений: ${stats.total_earnings}\n`;
      text += `• Ожидает выплаты: ${stats.pending_earnings}\n`;
      text += `• Выплачено: ${stats.paid_earnings}\n`;
      text += `• Сумма к выплате: ${stats.pending_amount || 0} RUB\n`;
      text += `• Общая сумма: ${stats.total_amount || 0} RUB\n\n`;
      
      if (earnings.length > 0) {
        text += `📋 Последние начисления:\n`;
        earnings.forEach((earning, i) => {
          const statusEmoji = {
            'PENDING': '⏳',
            'PAID': '✅',
            'CANCELLED': '❌'
          }[earning.status] || '❓';
          
          text += `${i + 1}. ${statusEmoji} ${earning.commission_amount} RUB\n`;
          text += `   Сделка #${earning.deal_id} | ${earning.currency}\n`;
          text += `   Дата: ${new Date(earning.created_at).toLocaleDateString('ru-RU')}\n\n`;
        });
      } else {
        text += `У вас пока нет начислений. Приглашайте друзей!`;
      }
      
      await ctx.reply(text);
    } catch (err) {
      console.error('[menu] Ошибка получения начислений:', err);
      await ctx.reply('Ошибка получения начислений. Попробуйте позже.');
    }
  });

  // Команда для запроса выплаты
  bot.command('withdraw_earnings', async (ctx) => {
    const userId = ctx.from.id;
    try {
      const stats = await getReferralEarningsStats(userId);
      
      if (!stats.pending_amount || stats.pending_amount < 100) {
        await ctx.reply('❌ Минимальная сумма для выплаты: 100 RUB\n\n' +
                       `Ваш баланс: ${stats.pending_amount || 0} RUB`);
        return;
      }
      
      // Здесь будет логика для создания заявки на выплату
      // Пока просто уведомляем оператора
      const operatorUsername = OPERATOR_USERNAME ? OPERATOR_USERNAME.replace('@', '') : 'оператора';
      const userDisplayName = ctx.from?.username ? `@${ctx.from.username}` : (ctx.from?.id ? `tg://user?id=${ctx.from.id}` : 'неизвестно');
      
      let operatorTarget;
      if (OPERATOR_CHAT_ID) {
        operatorTarget = OPERATOR_CHAT_ID;
      } else {
        const operatorChatId = await getOperatorChatId(operatorUsername, BOT_TOKEN);
        operatorTarget = operatorChatId || `@${operatorUsername}`;
      }
      
      await ctx.telegram.sendMessage(
        operatorTarget,
        `💰 Запрос на выплату реферальных начислений!\n\n` +
        `Пользователь: ${userDisplayName}\n` +
        `Сумма к выплате: ${stats.pending_amount} RUB\n` +
        `Количество начислений: ${stats.pending_earnings}\n\n` +
        `Для обработки используйте команду /pay_earnings ${userId}`
      );
      
      await ctx.reply(`✅ Заявка на выплату ${stats.pending_amount} RUB отправлена оператору.\n\n` +
                      `Ожидайте обработки в течение 24 часов.`);
      
    } catch (err) {
      console.error('[menu] Ошибка запроса выплаты:', err);
      await ctx.reply('Ошибка создания заявки на выплату. Попробуйте позже.');
    }
  });

  // Обработчик кнопки "Запросить выплату"
  bot.action('request_withdrawal', async (ctx) => {
    const userId = ctx.from.id;
    const username = ctx.from.username;
    try {
      const stats = await getReferralEarningsStats(userId);
      
      if (!stats.pending_amount || stats.pending_amount < 100) {
        await ctx.answerCbQuery('❌ Минимальная сумма для выплаты: 100 RUB');
        return;
      }
      
      // Отслеживаем запрос на выплату
      analytics.trackReferralWithdrawalRequested(userId, username, stats.pending_amount, stats.pending_earnings);
      
      // Уведомляем оператора
      const operatorUsername = OPERATOR_USERNAME ? OPERATOR_USERNAME.replace('@', '') : 'оператора';
      const userDisplayName = ctx.from?.username ? `@${ctx.from.username}` : (ctx.from?.id ? `tg://user?id=${ctx.from.id}` : 'неизвестно');
      
      let operatorTarget;
      if (OPERATOR_CHAT_ID) {
        operatorTarget = OPERATOR_CHAT_ID;
      } else {
        const operatorChatId = await getOperatorChatId(operatorUsername, BOT_TOKEN);
        operatorTarget = operatorChatId || `@${operatorUsername}`;
      }
      
      await ctx.telegram.sendMessage(
        operatorTarget,
        `💰 Запрос на выплату реферальных начислений!\n\n` +
        `Пользователь: ${userDisplayName}\n` +
        `Сумма к выплате: ${stats.pending_amount} RUB\n` +
        `Количество начислений: ${stats.pending_earnings}\n\n` +
        `Для обработки используйте команду /pay_earnings ${userId}`
      );
      
      await ctx.answerCbQuery('✅ Заявка отправлена оператору');
      await ctx.editMessageText(
        ctx.callbackQuery.message.text + '\n\n✅ Заявка на выплату отправлена оператору. Ожидайте обработки в течение 24 часов.'
      );
      
    } catch (err) {
      console.error('[menu] Ошибка запроса выплаты:', err);
      await ctx.answerCbQuery('❌ Ошибка создания заявки');
    }
  });
} 