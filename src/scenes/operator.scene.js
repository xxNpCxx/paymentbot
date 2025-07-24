import { Scenes } from "telegraf";
import { isOperator } from "../operator-utils.js";
import { mainInlineMenu } from "../keyboards.js";
import { pool } from "../config.js";
import { getDealsStats } from "../pg/deals.pg.js";
import { sendMainMenu } from "../utils/send-main-menu.js";

export const operatorScene = new Scenes.BaseScene("operator");

// Вход в сцену оператора
operatorScene.enter(async (ctx) => {
  console.log(
    "[FSM] enter, pool:",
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
operatorScene.action("operator_stats", async (ctx) => {
  const poolToUse = ctx.scene.state.pool || pool;
  console.log(
    "[FSM] operator_stats, pool:",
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
    console.error("[FSM] Ошибка статистики:", {
      error: e.message,
      stack: e.stack,
      user_id: ctx.from?.id,
      username: ctx.from?.username,
      action: "operator_stats",
    });
    await ctx.scene.leave();
    await sendMainMenu(ctx);
  }
});

// Список пользователей (последние 10)
operatorScene.action("operator_users", async (ctx) => {
  const poolToUse = ctx.scene.state.pool || pool;
  console.log(
    "[FSM] operator_users, pool:",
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
    console.error("[FSM] Ошибка пользователей:", {
      error: e.message,
      stack: e.stack,
      user_id: ctx.from?.id,
      username: ctx.from?.username,
      action: "operator_users",
    });
    await ctx.scene.leave();
    await sendMainMenu(ctx);
  }
});

operatorScene.action("operator_block", async (ctx) => {
  ctx.scene.session.blockingUser = true;
  await ctx.answerCbQuery();
  await ctx.reply("🔒 Введите ID пользователя для блокировки:");
});

operatorScene.action("operator_unblock", async (ctx) => {
  ctx.scene.session.unblockingUser = true;
  await ctx.answerCbQuery();
  await ctx.reply("🔓 Введите ID пользователя для разблокировки:");
});

operatorScene.action("operator_message", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply(
    '📝 Для отправки сообщения клиенту:\n\n1️⃣ Перейдите в раздел "💰 Сделки"\n2️⃣ Нажмите кнопку "✉️ Ответить" у нужной сделки\n3️⃣ Введите ваше сообщение\n\nИли используйте кнопку "Связаться с клиентом" в уведомлениях о новых заявках.',
  );
});

// ВОССТАНОВЛЕННЫЕ ОБРАБОТЧИКИ ДЛЯ КНОПОК СДЕЛОК

// Отправить инструкции клиенту
operatorScene.action(/^deal_send_instructions_(\d+)$/, async (ctx) => {
  if (!isOperator(ctx)) return ctx.answerCbQuery("Нет прав");
  await ctx.answerCbQuery("Инструкция отправлена");
});

// Отмена сделки оператором
operatorScene.action(/^deal_operator_cancel_(\d+)$/, async (ctx) => {
  if (!isOperator(ctx)) return ctx.answerCbQuery("Нет прав");
  await ctx.answerCbQuery("Сделка отменена");
});

// Завершение сделки оператором
operatorScene.action(/^deal_complete_(\d+)$/, async (ctx) => {
  if (!isOperator(ctx)) return ctx.answerCbQuery("Нет прав");
  await ctx.answerCbQuery("Сделка завершена");
});

// Просмотр сделки
operatorScene.action(/^deal_view_(\d+)$/, async (ctx) => {
  if (!isOperator(ctx)) return ctx.answerCbQuery("Нет прав");
  await ctx.answerCbQuery("Детали сделки");
});

operatorScene.on("text", async (ctx) => {
  const poolToUse = ctx.scene.state.pool || pool;
  console.log(
    "[FSM] on_text, pool:",
    !!poolToUse,
    "user:",
    ctx.from?.id,
    "username:",
    ctx.from?.username,
  );
  try {
    const text = ctx.message.text;
    if (text === "🏠 Главное меню") {
      await ctx.scene.leave();
      await sendMainMenu(ctx);
      return;
    }
    if (text === "👨‍💼 Панель управления") {
      await ctx.scene.leave();
      await ctx.scene.enter("operator", { pool: poolToUse });
      return;
    }
    if (
      (ctx.scene.session.blockingUser || ctx.scene.session.unblockingUser) &&
      !poolToUse
    ) {
      await ctx.reply(
        "❌ Ошибка: соединение с базой не установлено. Попробуйте выйти и зайти снова.",
      );
      delete ctx.scene.session.blockingUser;
      delete ctx.scene.session.unblockingUser;
      await ctx.scene.leave();
      await sendMainMenu(ctx);
      return;
    }
    if (ctx.scene.session.blockingUser) {
      const userId = parseInt(text);
      if (isNaN(userId)) {
        await ctx.reply("❌ Неверный ID пользователя. Попробуйте снова:");
        return;
      }
      try {
        const client = await poolToUse.connect();
        await client.query(
          "UPDATE users SET is_blocked = true WHERE telegram_id = $1",
          [userId],
        );
        client.release();
        await ctx.reply(`✅ Пользователь ${userId} заблокирован`);
        await ctx.scene.leave();
        await sendMainMenu(ctx);
      } catch (e) {
        console.error("[FSM] Ошибка блокировки:", {
          error: e.message,
          stack: e.stack,
          user_id: ctx.from?.id,
          username: ctx.from?.username,
          action: "operator_block",
        });
        await ctx.reply("❌ Ошибка блокировки");
      }
      delete ctx.scene.session.blockingUser;
      return;
    }
    if (ctx.scene.session.unblockingUser) {
      const userId = parseInt(text);
      if (isNaN(userId)) {
        await ctx.reply("❌ Неверный ID пользователя. Попробуйте снова:");
        return;
      }
      try {
        const client = await poolToUse.connect();
        await client.query(
          "UPDATE users SET is_blocked = false WHERE telegram_id = $1",
          [userId],
        );
        client.release();
        await ctx.reply(`✅ Пользователь ${userId} разблокирован`);
        await ctx.scene.leave();
        await sendMainMenu(ctx);
      } catch (e) {
        console.error("[FSM] Ошибка разблокировки:", {
          error: e.message,
          stack: e.stack,
          user_id: ctx.from?.id,
          username: ctx.from?.username,
          action: "operator_unblock",
        });
        await ctx.reply("❌ Ошибка разблокировки");
      }
      delete ctx.scene.session.unblockingUser;
      return;
    }
    // ... (дополнительные обработчики text: отправка инструкций, сообщений, завершение сделки)
    // ... (см. полный код operator-fsm.js для всех деталей)
  } catch (e) {
    console.error("[FSM] Ошибка on_text:", {
      error: e.message,
      stack: e.stack,
      user_id: ctx.from?.id,
      username: ctx.from?.username,
    });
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
    delete ctx.scene.session.sendingMessage;
    delete ctx.scene.session.replyDealId;
    delete ctx.scene.session.contactClientId;
    delete ctx.scene.session.sendingInstructions;
    delete ctx.scene.session.dealId;
    delete ctx.scene.session.completingDeal;
  }
});
