import { Scenes } from "telegraf";
import { isOperator } from "../operator-utils.js";
import { mainInlineMenu } from "../keyboards.js";
import { pool } from "../config.js";
import { sendMainMenu } from "../utils/send-main-menu.js";
import { logger } from "../utils/logger.js";
import {
  operatorStats,
  operatorUsers,
  operatorDeals,
  operatorEarnings,
  operatorBlock,
  operatorUnblock,
  operatorMessage,
  dealSendInstructions,
  dealOperatorCancel,
  dealComplete,
  dealView,
} from "../actions/operatorActions.js";
import {
  handleBlockUser,
  handleUnblockUser,
} from "../actions/operatorTextHandlers.js";
import { handleSendInstructions } from "../actions/operatorActions.js";

export const operatorScene = new Scenes.BaseScene("operator");

// Вход в сцену оператора
operatorScene.enter(async (ctx) => {
  logger.fsm(
    "enter, pool:",
    !!ctx.scene.state.pool,
    "user:",
    ctx.from?.id,
    "username:",
    ctx.from?.username,
  );
  if (!isOperator(ctx)) {
    await ctx.reply("❌ У вас нет прав оператора");
    return ctx.scene.leave();
  }
  await ctx.reply(
    "👨‍💼 Панель оператора",
    {
      reply_markup: {
        inline_keyboard: [
          [{ text: "📊 Статистика", callback_data: "operator_stats" }],
          [{ text: "💰 Сделки", callback_data: "operator_deals" }],
          [{ text: "👥 Пользователи", callback_data: "operator_users" }],
          [
            {
              text: "💸 Реферальные выплаты",
              callback_data: "operator_earnings",
            },
          ],
          [
            {
              text: "🔒 Блокировка пользователя",
              callback_data: "operator_block",
            },
          ],
          [
            {
              text: "🔓 Разблокировка пользователя",
              callback_data: "operator_unblock",
            },
          ],
          [
            {
              text: "📝 Отправить сообщение",
              callback_data: "operator_message",
            },
          ],
        ],
      },
    },
    mainInlineMenu(isOperator(ctx), false),
  );
});

// Статистика
operatorScene.action("operator_stats", operatorStats);

// Список сделок
operatorScene.action("operator_deals", operatorDeals);

// Реферальные выплаты
operatorScene.action("operator_earnings", operatorEarnings);

// Список пользователей (последние 10)
operatorScene.action("operator_users", operatorUsers);

operatorScene.action("operator_block", operatorBlock);

operatorScene.action("operator_unblock", operatorUnblock);

operatorScene.action("operator_message", operatorMessage);

// ВОССТАНОВЛЕННЫЕ ОБРАБОТЧИКИ ДЛЯ КНОПОК СДЕЛОК

// Отправить инструкции клиенту
operatorScene.action(/^deal_send_instructions_(\d+)$/, dealSendInstructions);

// Отмена сделки оператором
operatorScene.action(/^deal_operator_cancel_(\d+)$/, dealOperatorCancel);

// Завершение сделки оператором
operatorScene.action(/^deal_complete_(\d+)$/, dealComplete);

// Просмотр сделки
operatorScene.action(/^deal_view_(\d+)$/, dealView);

// Обработчики пагинации и фильтров
operatorScene.action(/^deals_filter_(.+)_(\d+)$/, async (ctx) => {
  const filter = ctx.match[1];
  const page = parseInt(ctx.match[2]);
  const { showDealsPage } = await import("../actions/operatorActions.js");
  await showDealsPage(ctx, page, filter);
});

operatorScene.action(/^deals_page_(.+)_(\d+)$/, async (ctx) => {
  const filter = ctx.match[1];
  const page = parseInt(ctx.match[2]);
  const { showDealsPage } = await import("../actions/operatorActions.js");
  await showDealsPage(ctx, page, filter);
});

// Обработчик для кнопки-разделителя (игнорируем клики)
operatorScene.action("separator", async (ctx) => {
  await ctx.answerCbQuery();
});

operatorScene.on("message:text", async (ctx) => {
  const poolToUse = ctx.scene.state.pool || pool;
  try {
    if (
      (ctx.scene.session.blockingUser ||
        ctx.scene.session.unblockingUser ||
        ctx.scene.session.sendingInstructionsForDeal) &&
      !poolToUse
    ) {
      await ctx.reply(
        "❌ Ошибка: соединение с базой не установлено. Попробуйте выйти и зайти снова.",
      );
      delete ctx.scene.session.blockingUser;
      delete ctx.scene.session.unblockingUser;
      delete ctx.scene.session.sendingInstructionsForDeal;
      await ctx.scene.leave();
      await sendMainMenu(ctx);
      return;
    }

    if (ctx.scene.session.sendingInstructionsForDeal) {
      await handleSendInstructions(ctx, poolToUse);
      return;
    }

    if (ctx.scene.session.blockingUser) {
      await handleBlockUser(ctx, poolToUse);
      return;
    }

    if (ctx.scene.session.unblockingUser) {
      await handleUnblockUser(ctx, poolToUse);
      return;
    }
  } catch (e) {
    logger.error("[FSM] Ошибка on_text:", e);
    await ctx.scene.leave();
    await sendMainMenu(ctx);
  }
});

// ... (все остальные action-обработчики: contact_client, operator_deals, deal_send_instructions, deal_complete, deal_view, deal_operator_cancel, main_menu, leave и т.д.) ...

// Очищаем сессию при выходе
operatorScene.leave(async (ctx) => {
  if (ctx.scene.session) {
    delete ctx.scene.session.blockingUser;
    delete ctx.scene.session.unblockingUser;
    delete ctx.scene.session.sendingInstructionsForDeal;
  }
});
