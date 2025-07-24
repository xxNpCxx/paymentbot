import { Scenes, Markup } from "telegraf";
import { mainReplyMenu } from "../keyboards.js";
import { isOperator } from "../operator-utils.js";
import analytics from "../analytics.js";
import {
  getCryptoToUsdt,
  getUsdtToRub,
  validateAmount,
  calcTotalRub,
  validateWalletAddress,
} from "../crypto-utils.js";
import { getCommissionPercent } from "../utils/settings.pg.js";
import { sendMainMenu } from "../utils/send-main-menu.js";
import {
  dealCancel,
  dealCreate,
  dealContinue,
  dealUserPaid,
  dealUserCancel,
} from "../actions/dealActions.js";

export const dealScene = new Scenes.BaseScene("deal");

// Вход в сцену: создание новой сделки
dealScene.enter(async (ctx) => {
  console.log("[DEBUG] dealScene.enter", {
    sceneCurrent: ctx.scene?.current,
    session: ctx.session,
    sceneSession: ctx.scene?.session,
    sceneState: ctx.scene?.state,
    scenesMeta: ctx.session?.__scenes,
  });
  const data = ctx.callbackQuery?.data;
  let currency = null;

  if (data && data.startsWith("buy_")) {
    currency = data.replace("buy_", "");
  } else if (ctx.session.deal?.currency) {
    currency = ctx.session.deal.currency;
  }

  if (!currency) {
    await ctx.reply(
      "Ошибка: не выбрана валюта.",
      mainReplyMenu(isOperator(ctx) || ctx.from.id === 161693997),
    );
    return ctx.scene.leave();
  }

  // Отслеживаем вход в сцену сделки
  const userId = ctx.from.id;
  analytics.trackPurchaseStep(userId, "deal_enter", currency);

  // Вместо editMessageText отправляем картинку без подписи
  await ctx.replyWithPhoto({ source: "src/images/trade_start.jpg" });

  await ctx.reply(
    `Укажите сумму в ${currency} или же RUB:\nПример: 0.001 или 0,001 или 5030`,
    mainReplyMenu(isOperator(ctx) || ctx.from.id === 161693997),
  );

  ctx.session.deal = { currency };
  ctx.scene.state = { step: "amount", startTime: Date.now() };
});

// Обработка отмены сделки
dealScene.action("deal_cancel", dealCancel);

// Обработка текстовых сообщений - несколько вариантов для диагностики
dealScene.on("text", async (ctx, next) => {
  console.log(
    "🔥 [CRITICAL] dealScene.on('text') СРАБОТАЛ! Текст:",
    ctx.message?.text,
  );
  console.log("🔥 [CRITICAL] dealScene.on('text') вызывает next()");
  return await next();
});

dealScene.on("message", async (ctx, next) => {
  console.log(
    "📨 [CRITICAL] dealScene.on('message') СРАБОТАЛ! Type:",
    ctx.message?.text ? "text" : "other",
  );
  console.log("📨 [CRITICAL] dealScene.on('message') вызывает next()");
  return await next();
});

// Универсальный обработчик для всех событий
dealScene.use(async (ctx, next) => {
  console.log(
    "🌟 [CRITICAL] dealScene.use() СРАБОТАЛ! UpdateType:",
    ctx.updateType,
  );
  return await next();
});

// Дублированный обработчик для диагностики
dealScene.on("message:text", async (ctx) => {
  try {
    console.log(
      "🎯 [CRITICAL] dealScene.on message:text СРАБОТАЛ! Текст:",
      ctx.message?.text,
    );
    console.log("[DEBUG] dealScene.on message:text", {
      sceneCurrent: ctx.scene?.current?.id || ctx.scene?.current,
      session: ctx.session,
      sceneSession: ctx.scene?.session,
      sceneState: ctx.scene?.state,
      scenesMeta: ctx.session?.__scenes,
      message: ctx.message?.text,
    });
    const { step } = ctx.scene.state || {};
    const { currency } = ctx.session.deal || {};
    console.log("🔍 [CRITICAL] step:", step, "currency:", currency);

    // Обработка ввода суммы
    if (step === "amount") {
      const userId = ctx.from.id;
      let input = ctx.message.text.trim().replace(",", ".");
      let isRub = false;
      let amount;

      // Определяем, что пользователь ввёл сумму в рублях
      if (
        /rub|руб/i.test(input) ||
        (!isNaN(Number(input)) && Number(input) >= 1000)
      ) {
        isRub = true;
        amount = parseFloat(input);
      } else {
        try {
          amount = validateAmount(input);
        } catch {
          analytics.trackError(userId, new Error("Некорректная сумма"), {
            step: "amount",
            currency,
            input,
          });
          await ctx.reply(
            "Введите корректную сумму!",
            mainReplyMenu(isOperator(ctx) || ctx.from.id === 161693997),
          );
          return;
        }
      }

      // Получаем курсы
      let priceUsdt, usdtRub, totalRub, cryptoAmount;
      try {
        priceUsdt = await getCryptoToUsdt(currency);
        usdtRub = await getUsdtToRub();
        if (isRub) {
          cryptoAmount =
            Math.round((amount / (priceUsdt * usdtRub)) * 1e8) / 1e8;
          totalRub = amount;
        } else {
          cryptoAmount = amount;
          totalRub = Math.round(amount * priceUsdt * usdtRub);
        }
      } catch (error) {
        analytics.trackError(userId, error, {
          step: "amount",
          currency,
          amount,
        });
        await ctx.reply(
          "Ошибка получения курса. Попробуйте позже.",
          mainReplyMenu(isOperator(ctx) || ctx.from.id === 161693997),
        );
        await sendMainMenu(ctx);
        return ctx.scene.leave();
      }

      if (totalRub < 1500) {
        await ctx.reply(
          "Минимальная сумма покупки — 1500 RUB (без учёта наценки). Введите сумму больше.",
        );
        return;
      }

      ctx.session.deal = {
        ...ctx.session.deal,
        amount: cryptoAmount,
        priceUsdt,
        usdtRub,
        totalRub,
      };
      ctx.scene.state.step = "wallet";
      analytics.trackPurchaseStep(userId, "amount_entered", currency, {
        amount: cryptoAmount,
        totalRub,
      });

      let infoMsg = isRub
        ? `Вы хотите купить на ${totalRub} RUB. Это ${cryptoAmount} ${currency}.`
        : `Вы хотите купить ${cryptoAmount} ${currency}. Это ${totalRub} RUB.`;

      const commissionPercent = await getCommissionPercent();
      await ctx.reply(
        infoMsg +
          `\nКурс обмена: ${cryptoAmount} ${currency} = ${calcTotalRub(cryptoAmount, priceUsdt, usdtRub, commissionPercent)} RUB`,
        Markup.inlineKeyboard([
          [Markup.button.callback("Продолжить", "deal_continue")],
          [Markup.button.callback("Отмена", "deal_cancel")],
        ]),
      );
      return;
    }

    // Обработка ввода кошелька
    if (step === "wallet") {
      const userId = ctx.from.id;
      const wallet = ctx.message.text.trim();

      // Валидация кошелька
      if (!validateWalletAddress(currency, wallet)) {
        analytics.trackError(userId, new Error("Невалидный адрес кошелька"), {
          step: "wallet",
          currency,
          wallet,
        });
        await ctx.reply(
          "Введён некорректный адрес кошелька для выбранной валюты. Пожалуйста, проверьте и введите ещё раз.",
          mainReplyMenu(isOperator(ctx) || ctx.from.id === 161693997),
        );
        return;
      }

      ctx.session.deal.wallet = wallet;
      ctx.scene.state.step = "confirm";
      analytics.trackPurchaseStep(userId, "wallet_entered", currency, {
        wallet,
      });

      await ctx.reply(
        `Проверьте данные:\nВалюта: ${ctx.session.deal.currency}\nСумма: ${ctx.session.deal.amount}\nКошелек: ${wallet}\nКурс: ${ctx.session.deal.totalRub} RUB`,
        Markup.inlineKeyboard([
          [Markup.button.callback("Создать сделку", "deal_create")],
          [Markup.button.callback("Отмена", "deal_cancel")],
        ]),
      );
      return;
    }
  } catch (error) {
    console.error("❌ [CRITICAL] Ошибка в dealScene.on message:text:", error);
    await ctx.reply(
      "Произошла ошибка при обработке сообщения. Попробуйте ещё раз.",
    );
  }
});

// Создание сделки
dealScene.action("deal_create", dealCreate);

// Продолжение после ввода суммы
dealScene.action("deal_continue", dealContinue);

// Обработка подтверждения оплаты от пользователя
dealScene.action("deal_user_paid", dealUserPaid);

// Обработка отмены от пользователя
dealScene.action("deal_user_cancel", dealUserCancel);

// Очистка сессии при выходе
dealScene.leave(async (ctx) => {
  console.log("[DEBUG] dealScene.leave", {
    session: ctx.session,
    sceneSession: ctx.scene?.session,
    sceneState: ctx.scene?.state,
  });
  if (ctx.session) {
    delete ctx.session.deal;
  }
});
