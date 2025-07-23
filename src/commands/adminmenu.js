export function registerAdminMenuCommand(bot) {
  bot.command('adminmenu', async (ctx) => {
    if (ctx.from.id !== 161693997) {
      await ctx.reply('❌ Нет доступа');
      return;
    }
    // Удаляем старую клавиатуру
    await ctx.reply(' ', { reply_markup: { remove_keyboard: true } });
    // Отправляем новую клавиатуру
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