export function registerMainMenuCommand(bot, sendMainMenu) {
  bot.command('mainmenu', async (ctx) => {
    if (ctx.scene && ctx.scene.current) {
      await ctx.scene.leave();
    }
    await sendMainMenu(ctx);
  });
} 