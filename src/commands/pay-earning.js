import { logger } from "../utils/logger.js";

export function registerPayEarningCommand(bot, isOperator, markEarningAsPaid) {
  bot.command(/^pay_earning_(\d+)$/, async (ctx) => {
    if (!isOperator(ctx)) {
      await ctx.reply("❌ У вас нет прав оператора");
      return;
    }
    const earningId = parseInt(ctx.match[1]);
    try {
      // Отмечаем начисление как выплаченное
      const earning = await markEarningAsPaid(earningId, ctx.from.id);
      await ctx.reply(
        `✅ Реферальное начисление #${earningId} отмечено как выплаченное.\n\n` +
          `💰 Сумма: ${earning.commission_amount} RUB\n` +
          `👤 Реферер: ${earning.referrer_id}\n` +
          `📅 Дата: ${new Date(earning.paid_at).toLocaleDateString("ru-RU")}`,
      );
      // Уведомляем реферера о выплате
      try {
        await ctx.telegram.sendMessage(
          earning.referrer_id,
          `💰 Ваше реферальное начисление выплачено!\n\n` +
            `💵 Сумма: ${earning.commission_amount} RUB\n` +
            `📋 Сделка: #${earning.deal_id}\n` +
            `📅 Дата выплаты: ${new Date(earning.paid_at).toLocaleDateString("ru-RU")}\n\n` +
            `Спасибо за приглашение друзей!`,
        );
      } catch (notifyError) {
        logger.warn(
          `Не удалось уведомить пользователя ${earning.referrer_id} о выплате:`,
          notifyError.message,
        );
      }
    } catch (err) {
      logger.error("[bot] Ошибка выплаты начисления:", err);
      await ctx.reply(`❌ Ошибка выплаты начисления: ${err.message}`);
    }
  });
}
