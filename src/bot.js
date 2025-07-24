import { Telegraf, session, Scenes } from "telegraf";
import express from "express";
import { BOT_TOKEN, pool } from "./config.js";
import { sendMainMenu } from "./utils/send-main-menu.js";
// Импорт команд
import { registerStartCommand } from "./commands/start.js";
import { registerMyIdCommand } from "./commands/myid.js";
import { registerSetCommissionCommand } from "./commands/set-commission.js";
import { registerGetCommissionCommand } from "./commands/get-commission.js";
import { registerOperatorCommand } from "./commands/operator.js";
import { registerAdminMenuCommand } from "./commands/adminmenu.js";
import { registerForceKeyboardCommand } from "./commands/forcekeyboard.js";
import { registerPayEarningCommand } from "./commands/pay-earning.js";
import { registerPayEarningsCommand } from "./commands/pay-earnings.js";
import { registerMainMenuCommand } from "./commands/mainmenu.js";
// Импорт actions (пример)
// import { registerMainMenuAction } from './actions/main_menu.js';
// Импорт сцен (пример)
import { buyScene } from "./scenes/buy.scene.js";
import { dealScene } from "./scenes/deal.scene.js";
import { userDealsScene } from "./scenes/userDeals.scene.js";
import { operatorScene } from "./scenes/operator.scene.js";
import { manageOperatorsScene } from "./scenes/manageOperators.scene.js";
import { registerMenuHandlers } from "./handlers/menu.js";
import { registerGlobalReplyHandlers } from "./actions/globalReplyHandlers.js";
// Импорт утилит
import {
  setCommissionPercent,
  getCommissionPercent,
} from "./utils/settings.pg.js";
import { checkRole } from "./utils/settings.pg.js";
import { isOperator } from "./operator-utils.js";
import {
  markEarningAsPaid as markEarningAsPaidReferral,
  getReferralEarningsStats as getReferralEarningsStatsReferral,
} from "./pg/referral-earnings.pg.js";
import { setReferralCommissionPercent } from "./utils/settings.pg.js";

// Инициализация бота
const bot = new Telegraf(BOT_TOKEN);

// Middleware (пример)
bot.use(session());
// ... другие middleware (логирование, антиспам, блокировки и т.д.)

// Регистрация команд
registerStartCommand(bot, handleStart);
registerMyIdCommand(bot);
registerSetCommissionCommand(bot, setCommissionPercent);
registerGetCommissionCommand(bot, getCommissionPercent);
registerOperatorCommand(bot, isOperator, pool);
registerAdminMenuCommand(bot);
registerForceKeyboardCommand(bot, checkRole);
registerPayEarningCommand(bot, isOperator, markEarningAsPaidReferral);
registerPayEarningsCommand(
  bot,
  isOperator,
  getReferralEarningsStatsReferral,
  markEarningAsPaidReferral,
);
registerMainMenuCommand(bot, sendMainMenu);
// Регистрация actions
// registerMainMenuAction(bot, ...);
// ...
// Регистрация сцен
const stage = new Scenes.Stage([
  buyScene,
  dealScene,
  userDealsScene,
  operatorScene,
  manageOperatorsScene,
]);
bot.use(stage.middleware());
registerMenuHandlers(bot, stage);
registerGlobalReplyHandlers(bot);

// Запуск сервера и webhook
const app = express();
app.use(express.json());
const webhookPath = `/${BOT_TOKEN}`;
app.use(webhookPath, (req, res) => {
  bot.handleUpdate(req.body, res);
});
app.get("/health", (req, res) => {
  res.status(200).json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});
if (process.env.NODE_ENV !== "test") {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, async () => {
    console.log(`Server running on port ${PORT}`);
    // ... запуск планировщиков, установка webhook и т.д.
  });
}
// Все бизнес-функции, обработчики, PG, утилиты — только через импорты и регистрацию выше

// --- Универсальная функция для отправки главного меню (баннер + inline меню) ---
// Удалить локальную функцию sendMainMenu(ctx)

// Глобальный обработчик выхода в главное меню из любой сцены
bot.command("mainmenu", async (ctx) => {
  if (ctx.scene && ctx.scene.current) {
    await ctx.scene.leave();
  }
  await sendMainMenu(ctx);
});
bot.hears("🏠 Главное меню", async (ctx) => {
  if (ctx.scene && ctx.scene.current) {
    await ctx.scene.leave();
  }
  await sendMainMenu(ctx);
});
// Глобальный обработчик перехода в панель управления из любой сцены
bot.command("operator", async (ctx) => {
  if (!isOperator(ctx)) {
    await ctx.reply("❌ У вас нет прав оператора");
    return;
  }
  if (ctx.scene && ctx.scene.current) {
    await ctx.scene.leave();
  }
  await ctx.scene.enter("operator", { pool });
});
bot.hears("👨‍💼 Панель управления", async (ctx) => {
  if (!isOperator(ctx)) {
    await ctx.reply("❌ У вас нет прав оператора");
    return;
  }
  if (ctx.scene && ctx.scene.current) {
    await ctx.scene.leave();
  }
  await ctx.scene.enter("operator", { pool });
});

console.log("=== DIAGNOSTICS START ===");
console.log("BOT_TOKEN:", BOT_TOKEN);
console.log("NODE_ENV:", process.env.NODE_ENV);
console.log("REVIEW_GROUP_URL:", process.env.REVIEW_GROUP_URL);
console.log("NEWS_CHANNEL_URL:", process.env.NEWS_CHANNEL_URL);
console.log("=== DIAGNOSTICS END ===");

// Глобальный логгер всех update
bot.use(async (ctx, next) => {
  console.log("[DIAG] update:", JSON.stringify(ctx.update));
  console.log("[DIAG] updateType:", ctx.updateType);
  if (ctx.message) console.log("[DIAG] ctx.message:", ctx.message);
  if (ctx.startPayload)
    console.log("[DIAG] ctx.startPayload:", ctx.startPayload);
  if (ctx.session) console.log("[DIAG] ctx.session:", ctx.session);
  if (ctx.from) console.log("[DIAG] ctx.from:", ctx.from);
  if (ctx.chat) console.log("[DIAG] ctx.chat:", ctx.chat);
  return next();
});

// --- Логика старта вынесена в отдельную функцию ---
async function handleStart(ctx) {
  console.log(
    "[DEBUG] handleStart вызван, user:",
    ctx.from?.id,
    ctx.from?.username,
  );
  try {
    const payload =
      ctx.startPayload ||
      (ctx.message && ctx.message.text && ctx.message.text.split(" ")[1]);
    if (payload && !isNaN(Number(payload))) {
      const referrerId = Number(payload);
      const userId = ctx.from.id;
      const username = ctx.from.username;
      if (referrerId !== userId) {
        const { addReferral } = await import("./referrals.pg.js");
        const added = await addReferral(referrerId, userId);
        if (added) {
          console.log(
            `[referrals] Пользователь ${userId} пришёл по рефералу ${referrerId}`,
          );
          let newUser = username ? `@${username}` : `tg://user?id=${userId}`;
          try {
            await ctx.telegram.sendMessage(
              referrerId,
              `У вас новый реферал: ${newUser}`,
            );
          } catch (notifyErr) {
            console.warn(
              `[referrals] Не удалось отправить уведомление рефереру ${referrerId}:`,
              notifyErr.message,
            );
          }
        }
      } else {
        console.log(`[referrals] Самореферал: ${userId}`);
      }
    }
  } catch (err) {
    console.error("[referrals] Ошибка работы с базой рефералов:", err);
  }
  const userId = String(ctx.from.id);
  const isOwner = await checkRole(userId, "owner");
  const isAdmin = await checkRole(userId, "admin");
  const isOperatorRole = await checkRole(userId, "operator");
  const isOp = isOperatorRole || isAdmin || isOwner;
  console.log(
    "[handleStart] userId:",
    userId,
    "isOwner:",
    isOwner,
    "isAdmin:",
    isAdmin,
    "isOperator:",
    isOp,
  );
  // Убрана строка с пустым сообщением
  await sendMainMenu(ctx);
}

bot.start(async (ctx) => {
  console.log(
    "[DEBUG] /start обработчик вызван, user:",
    ctx.from?.id,
    ctx.from?.username,
  );
  await handleStart(ctx);
});
bot.command("start", async (ctx) => {
  console.log(
    "[DEBUG] /start через command() вызван, user:",
    ctx.from?.id,
    ctx.from?.username,
  );
  await handleStart(ctx);
});

bot.hears("🏠 Главное меню", async (ctx) => {
  const userId = String(ctx.from.id);
  const isOwner = await checkRole(userId, "owner");
  const isAdmin = await checkRole(userId, "admin");
  const isOperatorRole = await checkRole(userId, "operator");
  const isOp = isOperatorRole || isAdmin || isOwner;
  console.log(
    "[bot.hears Главное меню] userId:",
    userId,
    "isOwner:",
    isOwner,
    "isAdmin:",
    isAdmin,
    "isOperator:",
    isOp,
  );
  if (ctx.scene) {
    await ctx.scene.leave();
  }
  await sendMainMenu(ctx);
});

bot.action("admin_settings", async (ctx) => {
  const userId = String(ctx.from.id);
  const isOwner = await checkRole(userId, "owner");
  if (!isOwner) {
    await ctx.answerCbQuery("Нет доступа");
    return;
  }
  await ctx.editMessageText("⚙️ Настройки\n\nВыберите действие:", {
    reply_markup: {
      inline_keyboard: [
        [{ text: "Управление операторами", callback_data: "manage_operators" }],
        [{ text: "⬅️ Назад", callback_data: "admin_settings_back" }],
      ],
    },
  });
});

bot.action("manage_operators", async (ctx) => {
  const userId = String(ctx.from.id);
  const isOwner = await checkRole(userId, "owner");
  if (!isOwner) {
    await ctx.answerCbQuery("Нет доступа");
    return;
  }
  await ctx.answerCbQuery();
  await ctx.scene.enter("manage_operators");
});

// Глобальный middleware для логирования и спец. команд ДО stage.middleware()
bot.use(async (ctx, next) => {
  // Логирование
  console.log(
    "[FSM] ctx.scene.current:",
    ctx.scene?.current?.id || ctx.scene?.current,
  );
  console.log("[DIAG] update:", JSON.stringify(ctx.update));
  console.log("[DIAG] updateType:", ctx.updateType);
  if (ctx.message) console.log("[DIAG] ctx.message:", ctx.message);
  if (ctx.startPayload)
    console.log("[DIAG] ctx.startPayload:", ctx.startPayload);
  if (ctx.session) console.log("[DIAG] ctx.session:", ctx.session);
  if (ctx.from) console.log("[DIAG] ctx.from:", ctx.from);
  if (ctx.chat) console.log("[DIAG] ctx.chat:", ctx.chat);

  // Если пользователь в сцене — сразу next()
  if (ctx.scene && ctx.scene.current) {
    return await next();
  }

  // Спец. обработка /start
  if (
    ctx.message &&
    typeof ctx.message.text === "string" &&
    ctx.message.text.startsWith("/start")
  ) {
    console.log(
      "[DEBUG] /start обработан вручную через middleware, user:",
      ctx.from?.id,
      ctx.from?.username,
    );
    await handleStart(ctx);
    return;
  }
  // Обработка ввода комиссии (пример)
  if (ctx.from?.id === 161693997 && ctx.session?.awaitingCommissionInput) {
    const input = ctx.message.text.trim();
    const percent = parseFloat(input);
    if (isNaN(percent) || percent < 0 || percent > 1) {
      await ctx.reply(
        "Ошибка: процент должен быть числом от 0 до 1. Например: 0.2 для 20%.",
      );
      return;
    }
    await setCommissionPercent(percent);
    await ctx.reply(
      `✅ Комиссия за покупку успешно обновлена: ${(percent * 100).toFixed(2)}%`,
    );
    ctx.session.awaitingCommissionInput = false;
    return;
  }
  if (
    ctx.from?.id === 161693997 &&
    ctx.session?.awaitingReferralCommissionInput
  ) {
    const input = ctx.message.text.trim();
    const percent = parseFloat(input);
    if (isNaN(percent) || percent < 0 || percent > 1) {
      await ctx.reply(
        "Ошибка: процент должен быть числом от 0 до 1. Например: 0.25 для 25%.",
      );
      return;
    }
    await setReferralCommissionPercent(percent);
    await ctx.reply(
      `✅ Реферальная комиссия успешно обновлена: ${(percent * 100).toFixed(2)}%`,
    );
    ctx.session.awaitingReferralCommissionInput = false;
    return;
  }
  // Для всех остальных сообщений
  await next();
});

bot.command("adminmenu", async (ctx) => {
  if (ctx.from.id !== 161693997) {
    await ctx.reply("❌ Нет доступа");
    return;
  }
  // Удаляем старую клавиатуру
  await ctx.reply(" ", { reply_markup: { remove_keyboard: true } });
  // Отправляем новую клавиатуру
  await ctx.reply("Тестовая клавиатура:", {
    reply_markup: {
      keyboard: [["⚙️ Настройки"]],
      resize_keyboard: true,
      one_time_keyboard: false,
      persistent: true,
    },
  });
});

bot.command("forcekeyboard", async (ctx) => {
  const userId = String(ctx.from.id);
  const isOwner = await checkRole(userId, "owner");
  const isAdmin = await checkRole(userId, "admin");
  if (!isOwner && !isAdmin) {
    await ctx.reply("❌ Нет доступа");
    return;
  }
  await ctx.reply(" ", { reply_markup: { remove_keyboard: true } });
  await ctx.reply("Тестовая клавиатура:", {
    reply_markup: {
      keyboard: [["⚙️ Настройки"]],
      resize_keyboard: true,
      one_time_keyboard: false,
      persistent: true,
    },
  });
});
