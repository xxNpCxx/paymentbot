// Action-обработчики для operatorScene
import { isOperator } from "../operator-utils.js";
import { pool } from "../config.js";
import {
  getDealsStats,
  getAllDeals,
  getDeal,
  getDealsCount,
} from "../pg/deals.pg.js";
import { sendMainMenu } from "../utils/send-main-menu.js";
import { logger } from "../utils/logger.js";

export const operatorStats = async (ctx) => {
  const poolToUse = ctx.scene.state.pool || pool;
  logger.fsm(
    "operator_stats, pool:",
    !!poolToUse,
    "user:",
    ctx.from?.id,
    "username:",
    ctx.from?.username,
  );
  try {
    if (!poolToUse) {
      await ctx.reply(
        "❌ Ошибка: соединение с базой не установлено. Попробуйте выйти и зайти снова.",
      );
      await ctx.scene.leave();
      await sendMainMenu(ctx);
      return;
    }
    const client = await poolToUse.connect();
    const userCount = await client.query("SELECT COUNT(*) FROM users");
    const newUsersToday = await client.query(
      "SELECT COUNT(*) FROM users WHERE first_seen >= CURRENT_DATE",
    );
    const transactionCount = await client.query(
      "SELECT COUNT(*) FROM transactions",
    );
    const blockedUsers = await client.query(
      "SELECT COUNT(*) FROM users WHERE is_blocked = true",
    );
    client.release();
    const dealsStats = await getDealsStats();
    const stats = `\n📊 Статистика:\n\n👥 Пользователи: ${userCount.rows[0].count}\n🆕 Новых сегодня: ${newUsersToday.rows[0].count}\n💳 Транзакций: ${transactionCount.rows[0].count}\n🚫 Заблокированных: ${blockedUsers.rows[0].count}\n\n💰 Сделки:\n📈 Всего сделок: ${dealsStats.total_deals}\n✅ Завершённых: ${dealsStats.completed_deals}\n❌ Отменённых: ${dealsStats.cancelled_deals}\n🔄 Активных: ${dealsStats.active_deals}\n💵 Общий объём: ${dealsStats.total_volume || 0} RUB`;
    await ctx.answerCbQuery();
    await ctx.reply(stats);
  } catch (e) {
    logger.error("[FSM] Ошибка статистики:", {
      error: e.message,
      stack: e.stack,
      user_id: ctx.from?.id,
      username: ctx.from?.username,
      action: "operator_stats",
    });
    await ctx.scene.leave();
    await sendMainMenu(ctx);
  }
};

export const operatorUsers = async (ctx) => {
  const poolToUse = ctx.scene.state.pool || pool;
  logger.fsm(
    "operator_users, pool:",
    !!poolToUse,
    "user:",
    ctx.from?.id,
    "username:",
    ctx.from?.username,
  );
  try {
    if (!poolToUse) {
      await ctx.reply(
        "❌ Ошибка: соединение с базой не установлено. Попробуйте выйти и зайти снова.",
      );
      await ctx.scene.leave();
      await sendMainMenu(ctx);
      return;
    }
    const client = await poolToUse.connect();
    const users = await client.query(
      "SELECT telegram_id, username, first_name, first_seen, is_blocked FROM users ORDER BY first_seen DESC LIMIT 10",
    );
    client.release();
    let text = "👥 Последние 10 пользователей:\n\n";
    users.rows.forEach((u, i) => {
      text += `${i + 1}. ${u.is_blocked ? "🚫" : "✅"} @${u.username || "-"} (ID: ${u.telegram_id})\n   ${u.first_name || ""} | ${new Date(u.first_seen).toLocaleDateString("ru-RU")}\n`;
    });
    await ctx.answerCbQuery();
    await ctx.reply(text);
  } catch (e) {
    logger.error("[FSM] Ошибка пользователей:", {
      error: e.message,
      stack: e.stack,
      user_id: ctx.from?.id,
      username: ctx.from?.username,
      action: "operator_users",
    });
    await ctx.scene.leave();
    await sendMainMenu(ctx);
  }
};

export const operatorDeals = async (ctx) => {
  const page = 1;
  const filter = "all";
  return showDealsPage(ctx, page, filter);
};

export async function showDealsPage(ctx, page = 1, filter = "all") {
  logger.fsm(
    "showDealsPage, user:",
    ctx.from?.id,
    "page:",
    page,
    "filter:",
    filter,
  );
  try {
    if (!isOperator(ctx)) {
      await ctx.answerCbQuery("❌ У вас нет прав оператора");
      return;
    }

    const limit = 5; // Показываем по 5 сделок на странице
    const offset = (page - 1) * limit;

    const [deals, totalCount] = await Promise.all([
      getAllDeals(limit, offset, filter),
      getDealsCount(filter),
    ]);

    const totalPages = Math.ceil(totalCount / limit);

    if (deals.length === 0 && page === 1) {
      await ctx.answerCbQuery();
      await ctx.reply("📋 Сделок пока нет.");
      return;
    }

    const filterEmoji =
      {
        all: "📋",
        active: "🔄",
        completed: "✅",
        cancelled: "❌",
      }[filter] || "📋";

    let text = `${filterEmoji} Сделки (${totalCount}) - Стр. ${page}/${totalPages}\n\n`;

    const inline_keyboard = [];

    // Кнопки фильтров
    const filterButtons = [
      {
        text: filter === "all" ? "📋 Все" : "📋",
        callback_data: "deals_filter_all_1",
      },
      {
        text: filter === "active" ? "🔄 Активные" : "🔄",
        callback_data: "deals_filter_active_1",
      },
      {
        text: filter === "completed" ? "✅ Завершённые" : "✅",
        callback_data: "deals_filter_completed_1",
      },
      {
        text: filter === "cancelled" ? "❌ Отменённые" : "❌",
        callback_data: "deals_filter_cancelled_1",
      },
    ];
    inline_keyboard.push(filterButtons.slice(0, 2), filterButtons.slice(2));

    if (deals.length === 0) {
      text += "Нет сделок с выбранным фильтром.";
    } else {
      deals.forEach((deal, i) => {
        const statusEmoji =
          {
            STATUS_NEW: "🆕",
            STATUS_OPEN: "🔄",
            STATUS_USER_CONFIRM_PAYMENT: "💰",
            STATUS_SUCCESS: "✅",
            STATUS_OPERATOR_CANCEL_PAYMENT: "❌",
            STATUS_USER_CANCEL_PAYMENT: "❌",
            STATUS_PENDING_CHECK: "⏰",
          }[deal.status] || "❓";

        const statusText =
          {
            STATUS_NEW: "Новая",
            STATUS_OPEN: "Ожидает оплаты",
            STATUS_USER_CONFIRM_PAYMENT: "Ожидает проверки",
            STATUS_SUCCESS: "Завершена",
            STATUS_OPERATOR_CANCEL_PAYMENT: "Отменена оператором",
            STATUS_USER_CANCEL_PAYMENT: "Отменена пользователем",
            STATUS_PENDING_CHECK: "Ожидает проверки",
          }[deal.status] || "Неизвестный статус";

        text += `${offset + i + 1}. ${statusEmoji} Сделка #${deal.id}\n`;
        text += `💰 ${deal.currency}: ${deal.crypto_amount} | 💵 ${deal.fiat_amount} RUB\n`;
        text += `📊 Статус: ${statusText}\n`;
        text += `📅 ${new Date(deal.created_at).toLocaleDateString("ru-RU")}\n\n`;

        // Кнопки для каждой сделки с указанием номера
        const dealButtons = [];

        // Всегда добавляем кнопку просмотра
        dealButtons.push({
          text: `👁️ #${deal.id}`,
          callback_data: `deal_view_${deal.id}`,
        });

        // Кнопки в зависимости от статуса
        switch (deal.status) {
          case "STATUS_NEW":
          case "STATUS_OPEN":
            dealButtons.push({
              text: `📋 #${deal.id}`,
              callback_data: `deal_send_instructions_${deal.id}`,
            });
            dealButtons.push({
              text: `❌ #${deal.id}`,
              callback_data: `deal_operator_cancel_${deal.id}`,
            });
            break;
          case "STATUS_USER_CONFIRM_PAYMENT":
          case "STATUS_PENDING_CHECK":
            dealButtons.push({
              text: `✅ #${deal.id}`,
              callback_data: `deal_complete_${deal.id}`,
            });
            dealButtons.push({
              text: `❌ #${deal.id}`,
              callback_data: `deal_operator_cancel_${deal.id}`,
            });
            break;
        }

        // Добавляем кнопки этой сделки
        inline_keyboard.push(dealButtons);

        // Добавляем визуальный разделитель между сделками (кроме последней)
        if (i < deals.length - 1) {
          inline_keyboard.push([
            {
              text: "─────────────────────",
              callback_data: "separator",
            },
          ]);
        }
      });
    }

    // Кнопки навигации
    if (totalPages > 1) {
      const navButtons = [];
      if (page > 1) {
        navButtons.push({
          text: "◀️",
          callback_data: `deals_page_${filter}_${page - 1}`,
        });
      }
      if (page < totalPages) {
        navButtons.push({
          text: "▶️",
          callback_data: `deals_page_${filter}_${page + 1}`,
        });
      }
      if (navButtons.length > 0) {
        inline_keyboard.push(navButtons);
      }
    }

    await ctx.answerCbQuery();

    if (ctx.updateType === "callback_query" && ctx.callbackQuery.message) {
      await ctx.editMessageText(text, {
        reply_markup: { inline_keyboard },
      });
    } else {
      await ctx.reply(text, {
        reply_markup: { inline_keyboard },
      });
    }
  } catch (e) {
    logger.error("[FSM] Ошибка получения сделок:", {
      error: e.message,
      stack: e.stack,
      user_id: ctx.from?.id,
      username: ctx.from?.username,
      action: "showDealsPage",
    });
    console.error(e);
    await ctx.answerCbQuery();
    await ctx.reply("❌ Ошибка получения списка сделок.");
  }
}

export const operatorEarnings = async (ctx) => {
  logger.fsm(
    "operator_earnings, user:",
    ctx.from?.id,
    "username:",
    ctx.from?.username,
  );
  try {
    if (!isOperator(ctx)) {
      await ctx.answerCbQuery("❌ У вас нет прав оператора");
      return;
    }

    // Импортируем функции для работы с реферальными выплатами
    const { getReferralEarningsStats } = await import(
      "../pg/referral-earnings.pg.js"
    );

    const stats = await getReferralEarningsStats();

    let text = "💸 Статистика реферальных выплат:\n\n";
    text += `💰 Всего заработано: ${stats.total_earned || 0} RUB\n`;
    text += `✅ Выплачено: ${stats.total_paid || 0} RUB\n`;
    text += `⏳ К выплате: ${stats.total_pending || 0} RUB\n`;
    text += `👥 Пользователей с выплатами: ${stats.users_count || 0}\n`;

    await ctx.answerCbQuery();
    await ctx.reply(text);
  } catch (e) {
    logger.error("[FSM] Ошибка получения реферальных выплат:", {
      error: e.message,
      stack: e.stack,
      user_id: ctx.from?.id,
      username: ctx.from?.username,
      action: "operator_earnings",
    });
    console.error(e);
    await ctx.answerCbQuery();
    await ctx.reply("❌ Ошибка получения статистики реферальных выплат.");
  }
};

export const operatorBlock = async (ctx) => {
  ctx.scene.session.blockingUser = true;
  await ctx.answerCbQuery();
  await ctx.reply("🔒 Введите ID пользователя для блокировки:");
};

export const operatorUnblock = async (ctx) => {
  ctx.scene.session.unblockingUser = true;
  await ctx.answerCbQuery();
  await ctx.reply("🔓 Введите ID пользователя для разблокировки:");
};

export const operatorMessage = async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply(
    '📝 Для отправки сообщения клиенту:\n\n1️⃣ Перейдите в раздел "💰 Сделки"\n2️⃣ Нажмите кнопку "✉️ Ответить" у нужной сделки\n3️⃣ Введите ваше сообщение\n\nИли используйте кнопку "Связаться с клиентом" в уведомлениях о новых заявках.',
  );
};

export const dealSendInstructions = async (ctx) => {
  if (!isOperator(ctx)) return ctx.answerCbQuery("❌ Нет прав");

  const dealId = parseInt(ctx.match[1]);
  try {
    const deal = await getDeal(dealId);
    if (!deal) {
      await ctx.answerCbQuery("❌ Сделка не найдена");
      return;
    }

    // Сохраняем ID сделки в сессии для отправки инструкций
    ctx.scene.session.sendingInstructionsForDeal = dealId;
    await ctx.answerCbQuery();
    await ctx.reply(
      `📋 Введите инструкции для сделки #${dealId}:\n\n(Эти инструкции будут отправлены пользователю)`,
    );
  } catch (e) {
    logger.error("[FSM] Ошибка отправки инструкций:", e);
    console.error(e);
    await ctx.answerCbQuery("❌ Ошибка");
  }
};

export const dealOperatorCancel = async (ctx) => {
  if (!isOperator(ctx)) return ctx.answerCbQuery("❌ Нет прав");

  const dealId = parseInt(ctx.match[1]);
  try {
    const { cancelDeal } = await import("../pg/deals.pg.js");
    const deal = await getDeal(dealId);
    if (!deal) {
      await ctx.answerCbQuery("❌ Сделка не найдена");
      return;
    }

    await cancelDeal(dealId, "operator", "Отменено оператором");
    await ctx.answerCbQuery("✅ Сделка отменена");
    await ctx.reply(`❌ Сделка #${dealId} отменена оператором`);
  } catch (e) {
    logger.error("[FSM] Ошибка отмены сделки:", e);
    console.error(e);
    await ctx.answerCbQuery("❌ Ошибка отмены");
  }
};

export const dealComplete = async (ctx) => {
  if (!isOperator(ctx)) return ctx.answerCbQuery("❌ Нет прав");

  const dealId = parseInt(ctx.match[1]);
  try {
    const { completeDeal } = await import("../pg/deals.pg.js");
    const deal = await getDeal(dealId);
    if (!deal) {
      await ctx.answerCbQuery("❌ Сделка не найдена");
      return;
    }

    await completeDeal(dealId);
    await ctx.answerCbQuery("✅ Сделка завершена");
    await ctx.reply(`✅ Сделка #${dealId} успешно завершена!`);
  } catch (e) {
    logger.error("[FSM] Ошибка завершения сделки:", e);
    console.error(e);
    await ctx.answerCbQuery("❌ Ошибка завершения");
  }
};

export const dealView = async (ctx) => {
  if (!isOperator(ctx)) return ctx.answerCbQuery("❌ Нет прав");

  const dealId = parseInt(ctx.match[1]);
  try {
    const deal = await getDeal(dealId);
    if (!deal) {
      await ctx.answerCbQuery("❌ Сделка не найдена");
      return;
    }

    const statusText =
      {
        STATUS_NEW: "🆕 Новая",
        STATUS_OPEN: "🔄 Ожидает оплаты",
        STATUS_USER_CONFIRM_PAYMENT: "💰 Ожидает проверки",
        STATUS_SUCCESS: "✅ Завершена",
        STATUS_OPERATOR_CANCEL_PAYMENT: "❌ Отменена оператором",
        STATUS_USER_CANCEL_PAYMENT: "❌ Отменена пользователем",
        STATUS_PENDING_CHECK: "⏰ Ожидает проверки",
      }[deal.status] || "❓ Неизвестный статус";

    let details = `📋 Детали сделки #${dealId}\n\n`;
    details += `💰 Валюта: ${deal.currency}\n`;
    details += `💎 Сумма: ${deal.crypto_amount} ${deal.currency}\n`;
    details += `💵 Сумма в RUB: ${deal.fiat_amount} RUB\n`;
    details += `👛 Кошелек: ${deal.wallet_address}\n`;
    details += `👤 Пользователь ID: ${deal.user_id}\n`;
    details += `📊 Статус: ${statusText}\n`;
    details += `📅 Создана: ${new Date(deal.created_at).toLocaleString("ru-RU")}\n`;

    if (deal.updated_at && deal.updated_at !== deal.created_at) {
      details += `🔄 Обновлена: ${new Date(deal.updated_at).toLocaleString("ru-RU")}\n`;
    }

    if (deal.cancelled_at) {
      details += `❌ Отменена: ${new Date(deal.cancelled_at).toLocaleString("ru-RU")}\n`;
      if (deal.cancelled_reason) {
        details += `📝 Причина: ${deal.cancelled_reason}\n`;
      }
    }

    if (deal.payment_instructions) {
      details += `\n📝 Инструкции по оплате:\n${deal.payment_instructions}\n`;
    }

    if (deal.transaction_url) {
      details += `\n🔗 Ссылка на транзакцию: ${deal.transaction_url}\n`;
    }

    await ctx.answerCbQuery();
    await ctx.reply(details);
  } catch (e) {
    logger.error("[FSM] Ошибка просмотра сделки:", e);
    console.error(e);
    await ctx.answerCbQuery("❌ Ошибка");
  }
};

export const handleSendInstructions = async (ctx, poolToUse) => {
  const dealId = ctx.scene.session.sendingInstructionsForDeal;
  const instructions = ctx.message.text;

  try {
    // Получаем сделку
    const deal = await getDeal(dealId);
    if (!deal) {
      await ctx.reply("❌ Сделка не найдена.");
      delete ctx.scene.session.sendingInstructionsForDeal;
      return;
    }

    // Обновляем сделку с инструкциями
    const { updateDealStatus } = await import("../pg/deals.pg.js");
    await updateDealStatus(dealId, deal.status, {
      payment_instructions: instructions,
    });

    // Отправляем инструкции пользователю
    try {
      await ctx.telegram.sendMessage(
        deal.user_id,
        `📋 Инструкции по оплате для сделки #${dealId}:\n\n${instructions}\n\n💡 После выполнения оплаты нажмите кнопку "✅ Я оплатил" в боте.`,
      );

      await ctx.reply(
        `✅ Инструкции для сделки #${dealId} отправлены пользователю!`,
      );
    } catch (sendError) {
      logger.error("[FSM] Ошибка отправки инструкций пользователю:", sendError);
      console.error(sendError);
      await ctx.reply(
        `⚠️ Инструкции сохранены, но не удалось отправить пользователю. Возможно, пользователь заблокировал бота.`,
      );
    }

    delete ctx.scene.session.sendingInstructionsForDeal;
  } catch (e) {
    logger.error("[FSM] Ошибка обработки инструкций:", e);
    console.error(e);
    await ctx.reply("❌ Ошибка отправки инструкций.");
    delete ctx.scene.session.sendingInstructionsForDeal;
  }
};
