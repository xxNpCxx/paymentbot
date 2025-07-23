export function registerGetCommissionCommand(bot, getCommissionPercent) {
  bot.command('get_commission', async (ctx) => {
    if (ctx.from.id !== 161693997) {
      await ctx.reply('❌ У вас нет прав для просмотра комиссии.');
      return;
    }
    const percent = await getCommissionPercent();
    await ctx.reply(`Текущая комиссия: ${(percent * 100).toFixed(2)}%`);
  });
} 