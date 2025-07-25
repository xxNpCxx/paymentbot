import { mainInlineMenu, mainReplyMenu } from "../keyboards.js";
import { isOperator } from "../operator-utils.js";
import analytics from "../analytics.js";
import {
  createDeal,
  getDeal,
  updateDealStatus,
  cancelDeal,
  setDealExpiration,
  DEAL_STATUS,
} from "../pg/deals.pg.js";
import { Markup } from "telegraf";
import { logger } from "../utils/logger.js";

export const dealCancel = async (ctx) => {
  const userId = ctx.from.id;
  const username = ctx.from.username;
  const { dealId } = ctx.session.deal || {};
  const { startTime } = ctx.scene.state || {};
  analytics.trackPurchaseCancelled(
    userId,
    username,
    ctx.session.deal?.currency,
    ctx.session.deal?.amount,
    "deal_cancelled",
    "user_cancelled",
  );
  if (startTime) {
    const timeSpent = Date.now() - startTime;
    analytics.trackStepTime(
      userId,
      "deal_cancelled",
      ctx.session.deal?.currency,
      timeSpent,
    );
  }
  if (dealId) {
    try {
      await cancelDeal(dealId, "user", "Пользователь отменил сделку");
    } catch (err) {
      logger.error("[deal-fsm] Ошибка отмены сделки:", err);
    }
  }
  await ctx.answerCbQuery();
  await ctx.editMessageText("Сделка отменена.");
  await ctx.reply("Выберите действие:", mainInlineMenu());
  ctx.scene.leave();
};

export const dealCreate = async (ctx) => {
  const userId = ctx.from.id;
  const username = ctx.from.username;
  const { currency, amount, wallet, totalRub } = ctx.session.deal;
  analytics.trackButtonClickWithDetails(userId, username, "deal_create", {
    action_type: "create_deal",
    currency: currency,
    amount: amount,
    totalRub: totalRub,
  });
  await ctx.answerCbQuery();
  try {
    const deal = await createDeal(userId, currency, amount, totalRub, wallet);
    ctx.session.deal.dealId = deal.id;
    await updateDealStatus(deal.id, DEAL_STATUS.OPEN);
    const { getOperatorIds } = await import("../utils/settings.pg.js");
    const operatorIds = await getOperatorIds();
    const userDisplayName = username
      ? `@${username}`
      : userId
        ? `tg://user?id=${userId}`
        : "неизвестно";
    const notifyText =
      `🆕 Новая сделка #${deal.id}!\n\n` +
      `💰 Валюта: ${currency}\n` +
      `💎 Сумма: ${amount} ${currency}\n` +
      `💵 Сумма в RUB: ${totalRub} RUB\n` +
      `👛 Кошелек: ${wallet}\n` +
      `👤 Пользователь: ${userDisplayName}`;
    const notifyMarkup = {
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: "📝 Отправить инструкции",
              callback_data: `deal_send_instructions_${deal.id}`,
            },
          ],
          [
            {
              text: "❌ Отменить сделку",
              callback_data: `deal_operator_cancel_${deal.id}`,
            },
          ],
        ],
      },
    };
    for (const opId of operatorIds) {
      try {
        await ctx.telegram.sendMessage(opId, notifyText, notifyMarkup);
      } catch (e) {
        logger.error(
          `[deal-fsm] [DEBUG] Не удалось отправить уведомление оператору ${opId}:`,
          e.message,
          e,
        );
      }
    }
    await ctx.reply(
      `✅ Сделка #${deal.id} создана!\n\n` +
        `Ожидайте инструкции по оплате от оператора.`,
      Markup.inlineKeyboard([
        [Markup.button.callback("❌ Отменить сделку", "deal_cancel")],
      ]),
    );
    ctx.scene.state.step = "waiting_instructions";
  } catch (err) {
    logger.error("[deal-fsm] Ошибка создания сделки:", err);
    analytics.trackError(userId, err, {
      step: "deal_create",
      currency,
      amount,
    });
    await ctx.reply(
      "Ошибка создания сделки. Попробуйте позже.",
      mainInlineMenu(),
      mainReplyMenu(false, ctx.from.id === 161693997),
    );
    ctx.scene.leave();
  }
};

export const dealContinue = async (ctx) => {
  await ctx.answerCbQuery();
  ctx.scene.state.step = "wallet";
  await ctx.editMessageText?.(
    "Введите адрес кошелька для получения криптовалюты:",
  );
  await ctx.reply(
    "Введите адрес кошелька:",
    mainReplyMenu(isOperator(ctx) || ctx.from.id === 161693997),
  );
};

export const dealUserPaid = async (ctx) => {
  const userId = ctx.from.id;
  const username = ctx.from.username;
  const { dealId } = ctx.session.deal || {};
  if (!dealId) {
    await ctx.reply("Ошибка: сделка не найдена.", mainInlineMenu());
    return ctx.scene.leave();
  }
  analytics.trackButtonClickWithDetails(userId, username, "deal_user_paid", {
    action_type: "confirm_payment",
    deal_id: dealId,
  });
  await ctx.answerCbQuery();
  try {
    await updateDealStatus(dealId, DEAL_STATUS.USER_CONFIRM_PAYMENT);
    await setDealExpiration(dealId, 15);
    const deal = await getDeal(dealId);
    const userDisplayName = username
      ? `@${username}`
      : userId
        ? `tg://user?id=${userId}`
        : "неизвестно";
    const { getOperatorIds } = await import("../utils/settings.pg.js");
    const operatorIds = await getOperatorIds();
    const paidText =
      `💰 Пользователь подтвердил оплату!\n\n` +
      `Сделка #${dealId}\n` +
      `Пользователь: ${userDisplayName}\n` +
      `Сумма: ${deal.crypto_amount} ${deal.currency}\n` +
      `⏰ Время на проверку: 15 минут`;
    const paidMarkup = {
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: "✅ Закрыть сделку",
              callback_data: `deal_complete_${dealId}`,
            },
          ],
          [
            {
              text: "❌ Отменить сделку",
              callback_data: `deal_operator_cancel_${deal.id}`,
            },
          ],
        ],
      },
    };
    for (const opId of operatorIds) {
      try {
        await ctx.telegram.sendMessage(opId, paidText, paidMarkup);
      } catch (e) {
        logger.error(
          `[deal-fsm] Не удалось отправить уведомление оператору ${opId}:`,
          e.message,
        );
      }
    }
    await ctx.editMessageText?.(
      `✅ Оплата подтверждена!\n\n` +
        `Ожидайте проверки от оператора.\n` +
        `⏰ Время ожидания: 15 минут`,
    );
    ctx.scene.state.step = "waiting_operator_check";
  } catch (err) {
    logger.error("[deal-fsm] Ошибка подтверждения оплаты:", err);
    analytics.trackError(userId, err, {
      step: "deal_user_paid",
      deal_id: dealId,
    });
    await ctx.reply("Ошибка подтверждения оплаты. Попробуйте позже.");
  }
};

export const dealUserCancel = async (ctx) => {
  const userId = ctx.from.id;
  const username = ctx.from.username;
  const { dealId } = ctx.session.deal || {};
  if (!dealId) {
    await ctx.reply("Ошибка: сделка не найдена.", mainInlineMenu());
    return ctx.scene.leave();
  }
  analytics.trackButtonClickWithDetails(userId, username, "deal_user_cancel", {
    action_type: "cancel_deal",
    deal_id: dealId,
  });
  await ctx.answerCbQuery();
  try {
    await cancelDeal(dealId, "user", "Пользователь отменил сделку");
    const userDisplayName = username
      ? `@${username}`
      : userId
        ? `tg://user?id=${userId}`
        : "неизвестно";
    const { getOperatorIds: getOperatorIdsCancel } = await import(
      "../utils/settings.pg.js"
    );
    const operatorIdsCancel = await getOperatorIdsCancel();
    const cancelText =
      `❌ Сделка отменена пользователем!\n\n` +
      `Сделка #${dealId}\n` +
      `Пользователь: ${userDisplayName}`;
    for (const opId of operatorIdsCancel) {
      try {
        await ctx.telegram.sendMessage(opId, cancelText);
      } catch (e) {
        logger.error(
          `[deal-fsm] Не удалось отправить уведомление оператору ${opId}:`,
          e.message,
        );
      }
    }
    await ctx.editMessageText?.("❌ Сделка отменена.");
    await ctx.reply("Выберите действие:", mainInlineMenu());
    ctx.scene.leave();
  } catch (err) {
    logger.error("[deal-fsm] Ошибка отмены сделки:", err);
    analytics.trackError(userId, err, {
      step: "deal_user_cancel",
      deal_id: dealId,
    });
    await ctx.reply("Ошибка отмены сделки. Попробуйте позже.");
  }
};
