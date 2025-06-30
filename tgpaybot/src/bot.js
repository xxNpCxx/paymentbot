import { Telegraf, session, Scenes } from 'telegraf';
import { BOT_TOKEN } from './config.js';
import { mainMenu } from './keyboards.js';
import { buyScene } from './handlers/buy.js';
import { registerMenuHandlers } from './handlers/menu.js';

if (!BOT_TOKEN) {
  console.error('BOT_TOKEN не задан в .env');
  process.exit(1);
}

const bot = new Telegraf(BOT_TOKEN);

// FSM: сцена для покупки
const stage = new Scenes.Stage([buyScene]);
bot.use(session());
bot.use(stage.middleware());

// Меню и общие обработчики
registerMenuHandlers(bot, stage);

// Кнопки покупки (1-5)
bot.hears(/^Купить (BTC|XMR|LTC|USDT|ETH)$/i, async (ctx) => {
  await ctx.deleteMessage().catch(() => {});
  await ctx.scene.enter('buy');
});

// Глобальная обработка ошибок
bot.catch((err, ctx) => {
  console.error('Ошибка в обработчике:', err);
  ctx.reply('Произошла ошибка. Попробуйте позже.');
});

// Render.com поддержка: polling
if (process.env.RENDER) {
  bot.launch();
  console.log('Бот запущен в режиме polling (render.com)');
} else {
  bot.launch();
  console.log('Бот запущен локально');
}

// Graceful shutdown
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM')); 