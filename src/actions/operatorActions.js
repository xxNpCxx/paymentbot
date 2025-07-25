// Action-обработчики для operatorScene
import { isOperator } from "../operator-utils.js";
import { pool } from "../config.js";
import { getDealsStats, getAllDeals, getDeal } from "../pg/deals.pg.js";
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
  logger.fsm(
    "operator_deals, user:",
    ctx.from?.id,
    "username:",
    ctx.from?.username,
  );
  try {
    if (!isOperator(ctx)) {
      await ctx.answerCbQuery("❌ У вас нет прав оператора");
      return;
    }

    const deals = await getAllDeals(10); // Получаем последние 10 сделок

    if (deals.length === 0) {
      await ctx.answerCbQuery();
      await ctx.reply("📋 Сделок пока нет.");
      return;
    }

    let text = "💰 Последние сделки:\n\n";

    const inline_keyboard = [];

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

      text += `${i + 1}. ${statusEmoji} Сделка #${deal.id}\n`;
      text += `   ${deal.currency}: ${deal.crypto_amount}\n`;
      text += `   RUB: ${deal.fiat_amount}\n`;
      text += `   Статус: ${statusText}\n`;
      text += `   Дата: ${new Date(deal.created_at).toLocaleDateString("ru-RU")}\n\n`;

      // Кнопки для каждой сделки
      const dealButtons = [];

      dealButtons.push({
        text: "👁️ Просмотр",
        callback_data: `deal_view_${deal.id}`,
      });

      // Кнопки в зависимости от статуса
      switch (deal.status) {
        case "STATUS_NEW":
        case "STATUS_OPEN":
          dealButtons.push({
            text: "📋 Инструкции",
            callback_data: `deal_send_instructions_${deal.id}`,
          });
          dealButtons.push({
            text: "❌ Отменить",
            callback_data: `deal_operator_cancel_${deal.id}`,
          });
          break;
        case "STATUS_USER_CONFIRM_PAYMENT":
        case "STATUS_PENDING_CHECK":
          dealButtons.push({
            text: "✅ Завершить",
            callback_data: `deal_complete_${deal.id}`,
          });
          dealButtons.push({
            text: "❌ Отменить",
            callback_data: `deal_operator_cancel_${deal.id}`,
          });
          break;
      }

      inline_keyboard.push(dealButtons);
    });

    await ctx.answerCbQuery();
    await ctx.reply(text, {
      reply_markup: { inline_keyboard },
    });
  } catch (e) {
    logger.error("[FSM] Ошибка получения сделок:", {
      error: e.message,
      stack: e.stack,
      user_id: ctx.from?.id,
      username: ctx.from?.username,
      action: "operator_deals",
    });
    console.error(e);
    await ctx.answerCbQuery();
    await ctx.reply("❌ Ошибка получения списка сделок.");
  }
};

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

    // Здесь можно добавить логику отправки инструкций
    await ctx.answerCbQuery("📋 Функция отправки инструкций в разработке");
    await ctx.reply(
      `📋 Отправка инструкций для сделки #${dealId}\n\nЭта функция будет реализована позже.`,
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
