import { mainInlineMenu, operatorInlineKb, newsInlineKb } from '../keyboards.js';
import { getCryptoToUsdt } from '../utils.js';
import { OPERATOR_CHAT_ID, OPERATOR_USERNAME } from '../config.js';

export function registerMenuHandlers(bot, stage) {
  bot.start(async (ctx) => {
    try { await ctx.deleteMessage(); } catch (e) {}
    await ctx.reply('Добро пожаловать! Выберите действие:', mainInlineMenu());
  });

  // Inline-кнопки покупки: сразу переводим в FSM-сцену
  bot.action(/^buy_(BTC|XMR|LTC|USDT|ETH)$/, async (ctx) => {
    const currency = ctx.match[1];
    await ctx.answerCbQuery();
    ctx.session.buy = { currency };
    await ctx.scene.enter('buy');
  });

  bot.action('support', async (ctx) => {
    await ctx.answerCbQuery();
    await ctx.reply('Связь с оператором:', operatorInlineKb());
  });

  bot.action('rules', async (ctx) => {
    await ctx.answerCbQuery();
    await ctx.reply('Правила ...');
  });

  bot.action('sell_btc', async (ctx) => {
    await ctx.answerCbQuery();
    // Получаем ник пользователя
    const username = ctx.from?.username ? `@${ctx.from.username}` : (ctx.from?.id ? `tg://user?id=${ctx.from.id}` : 'неизвестно');
    // Получаем курс BTC к USDT
    let btcPrice = null;
    try {
      btcPrice = await getCryptoToUsdt('BTC');
    } catch {
      btcPrice = 'Ошибка получения курса';
    }
    // Формируем и отправляем заявку оператору
    const operatorChatId = OPERATOR_CHAT_ID;
    const operatorUsername = OPERATOR_USERNAME ? OPERATOR_USERNAME.replace('@', '') : 'оператора';
    let sent = false;
    try {
      await ctx.telegram.sendMessage(
        operatorChatId,
        `Заявка на продажу BTC!\nПользователь: ${username}\nПользователь хочет купить биткойн у оператора.\nТекущий курс BTC: ${btcPrice} USDT`
      );
      sent = true;
    } catch (e) {
      console.warn('Не удалось отправить заявку оператору (sell_btc):', e.description || e.message);
    }
    if (sent) {
      await ctx.reply('Ваша заявка на продажу BTC отправлена оператору. Ожидайте ответа.', mainInlineMenu());
    } else {
      await ctx.reply('Не удалось отправить заявку оператору. Пожалуйста, свяжитесь с поддержкой или попробуйте позже.', mainInlineMenu());
    }
  });
} 