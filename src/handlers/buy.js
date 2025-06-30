import { Scenes, Markup } from 'telegraf';
import { getCryptoToUsdt, getUsdtToRub, validateAmount, calcTotalRub } from '../utils.js';
import { cancelKb } from '../keyboards.js';

export const buyScene = new Scenes.BaseScene('buy');

buyScene.enter(async (ctx) => {
  // Получаем валюту из callbackQuery
  const data = ctx.callbackQuery?.data;
  let currency = null;
  if (data && data.startsWith('buy_')) {
    currency = data.replace('buy_', '');
    ctx.session.buy = { currency };
  } else if (ctx.session.buy?.currency) {
    currency = ctx.session.buy.currency;
  }
  if (!currency) {
    await ctx.reply('Ошибка: не выбрана валюта.');
    return ctx.scene.leave();
  }
  await ctx.reply(
    `Укажите сумму в ${currency} или же RUB:\nПример: 0.001 или 0,001 или 5030`,
    Markup.keyboard([['Отмена']]).resize()
  );
  ctx.session.buy = { currency };
  ctx.scene.state = { step: 'amount' };
});

buyScene.hears('Отмена', async (ctx) => {
  await ctx.reply('Действие отменено.', Markup.removeKeyboard());
  ctx.scene.leave();
});

buyScene.on('text', async (ctx) => {
  const { step } = ctx.scene.state || {};
  const { currency } = ctx.session.buy || {};
  if (step === 'amount') {
    let amount;
    try {
      amount = validateAmount(ctx.message.text);
    } catch {
      await ctx.reply('Введите корректную сумму!');
      return;
    }
    // Получаем курсы
    let priceUsdt, usdtRub, totalRub;
    try {
      priceUsdt = await getCryptoToUsdt(currency);
      usdtRub = await getUsdtToRub();
      totalRub = calcTotalRub(amount, priceUsdt, usdtRub, 0.2);
    } catch {
      await ctx.reply('Ошибка получения курса. Попробуйте позже.');
      return;
    }
    ctx.session.buy = { ...ctx.session.buy, amount, priceUsdt, usdtRub, totalRub };
    ctx.scene.state.step = 'pay';
    await ctx.reply(
      `Курс обмена: ${amount} ${currency} = ${totalRub} RUB (курс ${priceUsdt} USDT, USDT/RUB ${usdtRub}, +20%)`,
      Markup.keyboard([[`Оплатить по СБП (${totalRub} RUB)`, 'Отмена']]).resize()
    );
    return;
  }
  if (step === 'pay' && ctx.message.text.startsWith('Оплатить по СБП')) {
    ctx.scene.state.step = 'wallet';
    await ctx.reply(
      `Скопируйте и отправьте боту свой кошелек ${ctx.session.buy.currency}`,
      Markup.keyboard([['Отмена']]).resize()
    );
    return;
  }
  if (step === 'wallet') {
    const wallet = ctx.message.text.trim();
    ctx.session.buy.wallet = wallet;
    ctx.scene.state.step = 'confirm';
    await ctx.reply(
      `Проверьте данные:\nВалюта: ${ctx.session.buy.currency}\nСумма: ${ctx.session.buy.amount}\nКошелек: ${wallet}\nКурс: ${ctx.session.buy.totalRub} RUB`,
      Markup.keyboard([['Подтвердить', 'Отмена']]).resize()
    );
    return;
  }
  if (step === 'confirm' && ctx.message.text === 'Подтвердить') {
    // Отправить оператору
    const { currency, amount, wallet, totalRub } = ctx.session.buy;
    // Здесь укажите username оператора или chat_id
    const operator = process.env.OPERATOR_USERNAME || '@xxNpCxx';
    await ctx.telegram.sendMessage(
      operator,
      `Новая заявка!\nВалюта: ${currency}\nСумма: ${amount}\nКошелек: ${wallet}\nКурс: ${totalRub} RUB`
    );
    await ctx.reply('Ваша заявка отправлена оператору. Ожидайте ответа.', Markup.removeKeyboard());
    ctx.scene.leave();
    return;
  }
  await ctx.reply('Действие не распознано. Для отмены нажмите "Отмена".');
}); 