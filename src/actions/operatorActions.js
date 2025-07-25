// Action-обработчики для operatorScene
import { isOperator } from "../operator-utils.js";
import { pool } from "../config.js";
import { getDealsStats } from "../pg/deals.pg.js";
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
  if (!isOperator(ctx)) return ctx.answerCbQuery("Нет прав");
  await ctx.answerCbQuery("Инструкция отправлена");
};

export const dealOperatorCancel = async (ctx) => {
  if (!isOperator(ctx)) return ctx.answerCbQuery("Нет прав");
  await ctx.answerCbQuery("Сделка отменена");
};

export const dealComplete = async (ctx) => {
  if (!isOperator(ctx)) return ctx.answerCbQuery("Нет прав");
  await ctx.answerCbQuery("Сделка завершена");
};

export const dealView = async (ctx) => {
  if (!isOperator(ctx)) return ctx.answerCbQuery("Нет прав");
  await ctx.answerCbQuery("Детали сделки");
};
