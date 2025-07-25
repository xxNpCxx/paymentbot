import { logger } from "../utils/logger.js";

export function registerPayEarningsCommand(
  bot,
  isOperator,
  getReferralEarningsStats,
  markEarningAsPaid,
) {
  bot.command(/^pay_earnings_(\d+)$/, async (ctx) => {
    if (!isOperator(ctx)) {
      await ctx.reply("❌ У вас нет прав оператора");
      return;
    }
    const userId = parseInt(ctx.match[1]);
    try {
      const stats = await getReferralEarningsStats(userId);
      if (!stats.pending_amount || stats.pending_amount <= 0) {
        await ctx.reply(
          `❌ У пользователя ${userId} нет невыплаченных начислений.`,
        );
        return;
      }
      // Получаем все невыплаченные начисления пользователя
      const { getReferralEarnings } = await import(
        "../pg/referral-earnings.pg.js"
      );
      const pendingEarnings = await getReferralEarnings(userId, "PENDING");
      let paidCount = 0;
      let totalAmount = 0;
      for (const earning of pendingEarnings) {
        try {
          await markEarningAsPaid(earning.id, earning.referrer_id);
          paidCount++;
          totalAmount += parseFloat(earning.commission_amount);
        } catch (err) {
          logger.error(`Ошибка выплаты начисления ${earning.id}:`, err);
        }
      }
      await ctx.reply(
        `✅ Выплачено ${paidCount} начислений на сумму ${totalAmount.toFixed(2)} RUB пользователю ${userId}.`,
      );
      // Уведомляем пользователя
      try {
        await ctx.telegram.sendMessage(
          userId,
          `💰 Все ваши реферальные начисления выплачены!\n\n` +
            `💵 Сумма: ${totalAmount.toFixed(2)} RUB\n` +
            `📋 Количество: ${paidCount} начислений\n` +
            `📅 Дата: ${new Date().toLocaleDateString("ru-RU")}\n\n` +
            `Спасибо за приглашение друзей!`,
        );
      } catch (notifyError) {
        logger.warn(
          `Не удалось уведомить пользователя ${userId} о выплате:`,
          notifyError.message,
        );
      }
    } catch (err) {
      logger.error("[bot] Ошибка массовой выплаты:", err);
      await ctx.reply(`❌ Ошибка массовой выплаты: ${err.message}`);
    }
  });
}
