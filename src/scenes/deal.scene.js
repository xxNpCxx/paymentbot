import { Scenes, Markup } from "telegraf";
import { mainReplyMenu } from "../keyboards.js";
import { isOperator } from "../operator-utils.js";
// import analytics from "../analytics.js"; // УДАЛЕНО
import { logger } from "../utils/logger.js";

// Заглушка для analytics (аналитика удалена)
const analytics = {
  trackPurchaseStep: () => {},
  trackError: () => {},
};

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
  logger.megaScene("===== DEALSCENE.ENTER НАЧАЛО =====");
  logger.debug("dealScene.enter", {
    sceneCurrent: ctx.scene?.current,
    session: ctx.session,
    sceneSession: ctx.scene?.session,
    sceneState: ctx.scene?.state,
    scenesMeta: ctx.session?.__scenes,
  });
  logger.megaScene(
    "ctx.callbackQuery:",
    JSON.stringify(ctx.callbackQuery || {}, null, 2),
  );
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

  logger.megaScene("DEALSCENE.ENTER ЗАВЕРШЁН:");
  logger.megaScene("ctx.session:", JSON.stringify(ctx.session, null, 2));
  logger.megaScene(
    "ctx.scene.state:",
    JSON.stringify(ctx.scene.state, null, 2),
  );
  logger.megaScene("===== DEALSCENE.ENTER КОНЕЦ =====");
});

// Обработка отмены сделки
dealScene.action("deal_cancel", dealCancel);

// ОСНОВНОЙ обработчик текста (заменяет on("message:text"))
dealScene.hears(/.*/, async (ctx) => {
  try {
    logger.scene("===== DEALSCENE HEARS НАЧАЛО =====");
    logger.megaCritical("dealScene.hears СРАБОТАЛ! Текст:", ctx.message?.text);
    logger.scene(
      "ctx полностью:",
      JSON.stringify(
        {
          scene: ctx.scene?.current?.id,
          session: ctx.session,
          message: ctx.message,
          updateType: ctx.updateType,
        },
        null,
        2,
      ),
    );
    logger.debug("dealScene.hears", {
      sceneCurrent: ctx.scene?.current?.id || ctx.scene?.current,
      session: ctx.session,
      sceneSession: ctx.scene?.session,
      sceneState: ctx.scene?.state,
      scenesMeta: ctx.session?.__scenes,
      message: ctx.message?.text,
    });
    const { step } = ctx.scene.state || {};
    const { currency } = ctx.session.deal || {};
    logger.megaCritical("step:", step, "currency:", currency);

    // Обработка ввода суммы
    if (step === "amount") {
      const userId = ctx.from.id;
      let input = ctx.message.text.trim().replace(",", ".");
      let isRub = false;
      let amount;

      // Остальная логика из on("message:text")...
      logger.megaBuy("НАЧИНАЕМ ОБРАБОТКУ СУММЫ:", input);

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
        logger.comment(
          "Курсы получены",
          `BTC/USDT=${priceUsdt}, USDT/RUB=${usdtRub} — считаем промежуточные суммы`,
          { currency },
        );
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
        logger.comment(
          "Проверка минимума",
          "Сумма меньше 1500 RUB — останавливаемся",
          { totalRub },
        );
        return;
      }

      logger.comment(
        "Промежуточный расчёт",
        isRub
          ? `На ${totalRub} RUB это ~${cryptoAmount} ${currency} (без наценок)`
          : `${cryptoAmount} ${currency} ~ ${totalRub} RUB (без наценок)`,
        { priceUsdt, usdtRub },
      );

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
      logger.comment(
        "Применение наценок",
        `BTC +${Math.round(commissionPercent * 100)}%, Rapira +5% — считаем итог`,
        {
          calcRub: calcTotalRub(
            cryptoAmount,
            priceUsdt,
            usdtRub,
            commissionPercent,
          ),
        },
      );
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
        logger.comment(
          "Проверка кошелька",
          "Адрес не прошёл валидацию для выбранной валюты",
          { currency, wallet },
        );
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
      logger.comment("Проверка кошелька", "Адрес валиден — продолжаем", {
        currency,
        wallet,
      });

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
    logger.error("❌ CRITICAL Ошибка в dealScene.hears:", error);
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

// Обработка отмены от пользователяя
dealScene.action("deal_user_cancel", dealUserCancel);

// Очистка сессии при выходе
dealScene.leave(async (ctx) => {
  logger.debug("dealScene.leave", {
    session: ctx.session,
    sceneSession: ctx.scene?.session,
    sceneState: ctx.scene?.state,
  });
  if (ctx.session) {
    delete ctx.session.deal;
  }
});
