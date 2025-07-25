import { Telegraf, session, Scenes } from "telegraf";
import express from "express";
import { BOT_TOKEN, pool } from "./config.js";
import { sendMainMenu } from "./utils/send-main-menu.js";
import { logger, megaLog } from "./utils/logger.js";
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

// Middleware инициализируется ниже в правильном порядке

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

// КРИТИЧЕСКИ ВАЖНО: Session middleware и глобальный middleware ДО stage.middleware()
bot.use(session({ defaultSession: () => ({}) }));

// МАКСИМАЛЬНЫЕ ЛОГИ - ОБЛОЖИЛИ ВСЁ!
bot.use(async (ctx, next) => {
  megaLog.start();
  logger.mega("Время:", new Date().toISOString());
  logger.mega("updateType:", ctx.updateType);
  logger.mega("update:", JSON.stringify(ctx.update, null, 2));

  // Детальное логирование
  logger.fsm(
    "ctx.scene.current:",
    ctx.scene?.current?.id || ctx.scene?.current,
  );
  if (ctx.message) {
    logger.mega("📨 MESSAGE DETECTED!");
    logger.mega("📨 ctx.message:", JSON.stringify(ctx.message, null, 2));
  }
  if (ctx.callbackQuery) {
    logger.mega("🔘 CALLBACK_QUERY DETECTED!");
    logger.mega("🔘 data:", ctx.callbackQuery.data);
    logger.mega(
      "🔘 callbackQuery:",
      JSON.stringify(ctx.callbackQuery, null, 2),
    );
  }
  if (ctx.startPayload) logger.mega("▶️ startPayload:", ctx.startPayload);

  logger.mega("📦 session BEFORE:", JSON.stringify(ctx.session || {}, null, 2));
  logger.mega("👤 from:", JSON.stringify(ctx.from, null, 2));
  logger.mega("💬 chat:", JSON.stringify(ctx.chat, null, 2));

  // Проверяем сцену по сессии, а не по ctx.scene (которая ещё не инициализирована)
  if (ctx.session?.__scenes?.current) {
    logger.fsm(
      "Пользователь в сцене по сессии:",
      ctx.session.__scenes.current,
      "- передаём управление сценам",
    );
    logger.fsm(
      "КРИТИЧНО: вызываем return await next() для передачи в stage.middleware()",
    );
    const result = await next();
    logger.fsm("КРИТИЧНО: next() завершён, результат:", result);
    return result;
  }

  // Обработка ввода комиссии (без дублирования /start)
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
  logger.megaGlobal(
    "ГЛОБАЛЬНЫЙ MIDDLEWARE: передаём управление дальше через next()",
  );
  const nextResult = await next();
  logger.megaGlobal(
    "ГЛОБАЛЬНЫЙ MIDDLEWARE: next() завершён, результат:",
    nextResult,
  );
  megaLog.end();
  return nextResult;
});

// Stage middleware ПОСЛЕ глобального middleware
bot.use(stage.middleware());

// МЕГА ОТЛАДОЧНЫЙ middleware СРАЗУ после stage для проверки
bot.use(async (ctx, next) => {
  logger.megaStage("ПОСЛЕ stage.middleware():");
  logger.megaStage("ctx.scene.current:", ctx.scene?.current?.id);
  logger.megaStage(
    "ctx.scene:",
    JSON.stringify(ctx.scene?.current || {}, null, 2),
  );
  logger.megaStage(
    "ctx.session.__scenes:",
    JSON.stringify(ctx.session?.__scenes || {}, null, 2),
  );
  logger.megaStage(
    "ctx.session AFTER stage:",
    JSON.stringify(ctx.session || {}, null, 2),
  );
  const nextResult = await next();
  logger.megaStage("ПОСЛЕ stage next() завершён, результат:", nextResult);
  return nextResult;
});

// Глобальные обработчики ПОСЛЕ stage.middleware()
registerGlobalReplyHandlers(bot);
registerMenuHandlers(bot, stage);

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
    logger.info(`Server running on port ${PORT}`);
    // ... запуск планировщиков, установка webhook и т.д.
  });
}
// Все бизнес-функции, обработчики, PG, утилиты — только через импорты и регистрацию выше

// --- Универсальная функция для отправки главного меню (баннер + inline меню) ---
// Удалить локальную функцию sendMainMenu(ctx)

logger.debug("=== DIAGNOSTICS START ===");
logger.debug("BOT_TOKEN:", BOT_TOKEN);
logger.debug("NODE_ENV:", process.env.NODE_ENV);
logger.debug("REVIEW_GROUP_URL:", process.env.REVIEW_GROUP_URL);
logger.debug("NEWS_CHANNEL_URL:", process.env.NEWS_CHANNEL_URL);
logger.debug("=== DIAGNOSTICS END ===");

// Удалён дублированный middleware - логирование теперь в едином middleware ниже

// --- Логика старта вынесена в отдельную функцию ---
async function handleStart(ctx) {
  logger.debug("handleStart вызван, user:", ctx.from?.id, ctx.from?.username);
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
          logger.info(
            `[referrals] Пользователь ${userId} пришёл по рефералу ${referrerId}`,
          );
          let newUser = username ? `@${username}` : `tg://user?id=${userId}`;
          try {
            await ctx.telegram.sendMessage(
              referrerId,
              `У вас новый реферал: ${newUser}`,
            );
          } catch (notifyErr) {
            logger.warn(
              `[referrals] Не удалось отправить уведомление рефереру ${referrerId}:`,
              notifyErr.message,
            );
          }
        }
      } else {
        logger.info(`[referrals] Самореферал: ${userId}`);
      }
    }
  } catch (err) {
    logger.error("[referrals] Ошибка работы с базой рефералов:", err);
  }
  const userId = String(ctx.from.id);
  const isOwner = await checkRole(userId, "owner");
  const isAdmin = await checkRole(userId, "admin");
  const isOperatorRole = await checkRole(userId, "operator");
  const isOp = isOperatorRole || isAdmin || isOwner;
  logger.debug(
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
  logger.debug(
    "/start обработчик вызван, user:",
    ctx.from?.id,
    ctx.from?.username,
  );
  await handleStart(ctx);
});
bot.command("start", async (ctx) => {
  logger.debug(
    "/start через command() вызван, user:",
    ctx.from?.id,
    ctx.from?.username,
  );
  await handleStart(ctx);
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

// Дублированный middleware удалён - используется middleware выше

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
