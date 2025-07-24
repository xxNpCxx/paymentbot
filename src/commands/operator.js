export function registerOperatorCommand(bot, isOperator, pool) {
  bot.command('operator', async (ctx) => {
    if (!isOperator(ctx)) {
      await ctx.reply('❌ У вас нет прав оператора');
      return;
    }
    if (ctx.scene && ctx.scene.current) {
      await ctx.scene.leave();
    }
    await ctx.scene.enter('operator', { pool });
  });
} 