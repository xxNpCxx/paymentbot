export function registerStartCommand(bot, handleStart) {
  bot.start(async (ctx) => {
    console.log('[DEBUG] /start обработчик вызван, user:', ctx.from?.id, ctx.from?.username);
    await handleStart(ctx);
  });
  bot.command('start', async (ctx) => {
    console.log('[DEBUG] /start через command() вызван, user:', ctx.from?.id, ctx.from?.username);
    await handleStart(ctx);
  });
} 