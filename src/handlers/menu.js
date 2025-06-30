import { mainInlineMenu, operatorInlineKb, newsInlineKb } from '../keyboards.js';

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
    await ctx.reply('Ваша заявка отправлена оператору.');
  });
} 