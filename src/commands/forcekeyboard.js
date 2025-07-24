export function registerForceKeyboardCommand(bot, checkRole) {
  bot.command('forcekeyboard', async (ctx) => {
    const userId = String(ctx.from.id);
    const isOwner = await checkRole(userId, 'owner');
    const isAdmin = await checkRole(userId, 'admin');
    if (!isOwner && !isAdmin) {
      await ctx.reply('❌ Нет доступа');
      return;
    }
    await ctx.reply(' ', { reply_markup: { remove_keyboard: true } });
    await ctx.reply('Тестовая клавиатура:', {
      reply_markup: {
        keyboard: [['⚙️ Настройки']],
        resize_keyboard: true,
        one_time_keyboard: false,
        persistent: true
      }
    });
  });
} 