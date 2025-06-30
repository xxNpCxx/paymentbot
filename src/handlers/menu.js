import { mainMenu, operatorInlineKb, newsInlineKb } from '../keyboards.js';

export function registerMenuHandlers(bot, stage) {
  bot.start(async (ctx) => {
    try { await ctx.deleteMessage(); } catch (e) {}
    await ctx.reply('Добро пожаловать! Выберите действие:', mainMenu());
  });
  bot.hears('Поддержка оператора', (ctx) => ctx.reply('Связь с оператором:', operatorInlineKb()));
  bot.hears('Правила', (ctx) => ctx.reply('Правила ...', mainMenu()));
  bot.hears('Продать биткойн', (ctx) => ctx.reply('Ваша заявка отправлена оператору.')); // Можно доработать
  bot.hears('Новостной канал', (ctx) => ctx.reply('Наш новостной канал:', newsInlineKb()));
  bot.hears('Отмена', (ctx) => ctx.reply('Действие отменено.', mainMenu()));
} 