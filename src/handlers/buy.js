import { Scenes, Markup } from 'telegraf';
import { getCryptoToUsdt, getUsdtToRub, validateAmount, calcTotalRub, getOperatorChatId } from '../utils.js';
import { mainInlineMenu, mainMenuButton, inlineWithMainMenu } from '../keyboards.js';
import { OPERATOR_USERNAME, OPERATOR_CHAT_ID, BOT_TOKEN } from '../config.js';

export const buyScene = new Scenes.BaseScene('buy');

// Вход в сцену: пользователь выбрал валюту через inline-кнопку
buyScene.enter(async (ctx) => {
  const data = ctx.callbackQuery?.data;
  let currency = null;
  if (data && data.startsWith('buy_')) {
    currency = data.replace('buy_', '');
    ctx.session.buy = { currency };
  } else if (ctx.session.buy?.currency) {
    currency = ctx.session.buy.currency;
  }
  if (!currency) {
    await ctx.reply('Ошибка: не выбрана валюта.', mainMenuButton());
    return ctx.scene.leave();
  }
  await ctx.editMessageText?.(`Вы выбрали: ${currency}`);
  await ctx.reply(
    `Укажите сумму в ${currency} или же RUB:\nПример: 0.001 или 0,001 или 5030`,
    mainMenuButton()
  );
  ctx.session.buy = { currency };
  ctx.scene.state = { step: 'amount' };
});

// Обработка inline-кнопки "Отмена" на любом шаге
buyScene.action('buy_cancel', async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.editMessageText('Действие отменено.');
  await ctx.reply('Выберите действие:', mainInlineMenu());
  ctx.scene.leave();
});

// Обработка inline-кнопки "Главное меню"
buyScene.action('main_menu', async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.editMessageText('Вы возвращены в главное меню.');
  await ctx.reply('Выберите действие:', mainInlineMenu());
  ctx.scene.leave();
});

// Обработка кнопки "Главное меню" - высший приоритет
buyScene.hears('Главное меню', async (ctx) => {
  await ctx.reply('Вы возвращены в главное меню.', mainInlineMenu());
  ctx.scene.leave();
});

// Обработка force_reply для суммы
buyScene.on('text', async (ctx) => {
  if (ctx.message.text === 'Главное меню' || ctx.message.text === '🏠 Главное меню') {
    await ctx.reply('Вы возвращены в главное меню.', mainInlineMenu());
    return ctx.scene.leave();
  }
  const { step } = ctx.scene.state || {};
  const { currency } = ctx.session.buy || {};
  if (step === 'amount') {
    let amount;
    try {
      amount = validateAmount(ctx.message.text);
    } catch {
      await ctx.reply('Введите корректную сумму!', mainMenuButton());
      return;
    }
    // Получаем курсы
    let priceUsdt, usdtRub, totalRub;
    try {
      priceUsdt = await getCryptoToUsdt(currency);
      usdtRub = await getUsdtToRub();
      totalRub = calcTotalRub(amount, priceUsdt, usdtRub, 0.2);
    } catch {
      await ctx.reply('Ошибка получения курса. Попробуйте позже.', mainMenuButton());
      await ctx.reply('Вы возвращены в главное меню.', mainInlineMenu());
      return ctx.scene.leave();
    }
    ctx.session.buy = { ...ctx.session.buy, amount, priceUsdt, usdtRub, totalRub };
    ctx.scene.state.step = 'pay';
    await ctx.reply(
      `Курс обмена: ${amount} ${currency} = ${totalRub} RUB (курс ${priceUsdt} USDT, USDT/RUB ${usdtRub}, +20%)`,
      inlineWithMainMenu(Markup.inlineKeyboard([
        [Markup.button.callback(`Оплатить по СБП (${totalRub} RUB)`, 'buy_pay')],
        [Markup.button.callback('Отмена', 'buy_cancel')]
      ]))
    );
    return;
  }
  if (step === 'wallet') {
    const wallet = ctx.message.text.trim();
    ctx.session.buy.wallet = wallet;
    ctx.scene.state.step = 'confirm';
    await ctx.reply(
      `Проверьте данные:\nВалюта: ${ctx.session.buy.currency}\nСумма: ${ctx.session.buy.amount}\nКошелек: ${wallet}\nКурс: ${ctx.session.buy.totalRub} RUB`,
      inlineWithMainMenu(Markup.inlineKeyboard([
        [Markup.button.callback('Подтвердить', 'buy_confirm')],
        [Markup.button.callback('Отмена', 'buy_cancel')]
      ]))
    );
    return;
  }
});

// Обработка нажатия "Оплатить по СБП"
buyScene.action('buy_pay', async (ctx) => {
  await ctx.answerCbQuery();
  ctx.scene.state.step = 'wallet';
  await ctx.editMessageText?.('Скопируйте и отправьте боту свой кошелек ' + ctx.session.buy.currency);
  await ctx.reply('Введите адрес кошелька:', mainMenuButton());
});

// Обработка нажатия "Подтвердить"
buyScene.action('buy_confirm', async (ctx) => {
  await ctx.answerCbQuery();
  const { currency, amount, wallet, totalRub } = ctx.session.buy;
  const operatorUsername = OPERATOR_USERNAME ? OPERATOR_USERNAME.replace('@', '') : 'оператора';
  const username = ctx.from?.username ? `@${ctx.from.username}` : (ctx.from?.id ? `tg://user?id=${ctx.from.id}` : 'неизвестно');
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
      `Новая заявка!\nВалюта: ${currency}\nСумма: ${amount}\nКошелек: ${wallet}\nКурс: ${totalRub} RUB\nПользователь: ${username}`
    );
    sent = true;
  } catch (e) {
    console.warn('Не удалось отправить сообщение оператору:', e.description || e.message);
  }
  if (sent) {
    await ctx.editMessageText(`Ваша заявка отправлена оператору. Ожидайте ответа от @${operatorUsername}.`);
  } else {
    await ctx.editMessageText('Не удалось отправить заявку оператору. Пожалуйста, свяжитесь с поддержкой или попробуйте позже.');
  }
  await ctx.reply('Вы возвращены в главное меню.', mainInlineMenu());
  ctx.scene.leave();
}); 