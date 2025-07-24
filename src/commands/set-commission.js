export function registerSetCommissionCommand(bot, setCommissionPercent) {
  bot.command('set_commission', async (ctx) => {
    if (ctx.from.id !== 161693997) {
      await ctx.reply('❌ У вас нет прав для изменения комиссии.');
      return;
    }
    const args = ctx.message.text.split(' ');
    if (args.length !== 2) {
      await ctx.reply('Использование: /set_commission <доля>\nНапример: /set_commission 0.15 (15%)');
      return;
    }
    const percent = parseFloat(args[1]);
    if (isNaN(percent) || percent < 0 || percent > 1) {
      await ctx.reply('Ошибка: процент должен быть числом от 0 до 1. Например: 0.2 для 20%.');
      return;
    }
    try {
      await setCommissionPercent(percent);
      await ctx.reply(`✅ Комиссия успешно обновлена: ${(percent * 100).toFixed(2)}%`);
    } catch (e) {
      await ctx.reply('Ошибка при сохранении комиссии: ' + e.message);
    }
  });
} 