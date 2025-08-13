import { Scenes, Markup } from "telegraf";
import { mainInlineMenu, mainReplyMenu } from "../keyboards.js";
import {
  OPERATOR_USERNAME,
  OPERATOR_CHAT_ID,
  BOT_TOKEN,
  pool,
} from "../config.js";
import { getOperatorChatId, isOperator } from "../operator-utils.js";
// import analytics from "../analytics.js"; // УДАЛЕНО
import { logger } from "../utils/logger.js";

// Заглушка для analytics (аналитика удалена)
const analytics = {
  trackPurchaseStep: () => {},
  trackPurchaseCancelled: () => {},
  trackButtonClickWithDetails: () => {},
  trackStepTime: () => {},
  trackError: () => {},
  trackPurchaseComplete: () => {},
};

import {
  getCryptoToUsdt,
  getUsdtToRub,
  validateAmount,
  calcTotalRub,
  validateWalletAddress,
} from "../crypto-utils.js";
import { getCommissionPercent } from "../utils/settings.pg.js";

export const buyScene = new Scenes.BaseScene("buy");

// Очистка сессии при выходе
buyScene.leave(async (ctx) => {
  logger.debug("buyScene.leave", {
    session: ctx.session,
    sceneSession: ctx.scene?.session,
    sceneState: ctx.scene?.state,
  });
  if (ctx.session) {
    delete ctx.session.buy;
  }
});

// Вход в сцену: пользователь выбрал валюту через inline-кнопку
buyScene.enter(async (ctx) => {
  const data = ctx.callbackQuery?.data;
  let currency = null;
  if (data && data.startsWith("buy_")) {
    currency = data.replace("buy_", "");
    ctx.session.buy = { currency };
  } else if (ctx.session.buy?.currency) {
    currency = ctx.session.buy.currency;
  }
  if (!currency) {
    await ctx.reply(
      "Ошибка: не выбрана валюта.",
      mainReplyMenu(isOperator(ctx) || ctx.from.id === 161693997),
    );
    return ctx.scene.leave();
  }

  // Отслеживаем вход в сцену покупки
  const userId = ctx.from.id;
  analytics.trackPurchaseStep(userId, "enter", currency);

  await ctx.editMessageText?.(`Вы выбрали: ${currency}`);
  await ctx.reply(
    `Укажите сумму в ${currency} или же RUB:\nПример: 0.001 или 0,001 или 5030`,
    mainReplyMenu(isOperator(ctx) || ctx.from.id === 161693997),
  );
  ctx.session.buy = { currency };
  ctx.scene.state = { step: "amount", startTime: Date.now() };
});

// Обработка inline-кнопки "Отмена" на любом шаге
buyScene.action("buy_cancel", async (ctx) => {
  const userId = ctx.from.id;
  const username = ctx.from.username;
  const { currency, amount } = ctx.session.buy || {};
  const { startTime } = ctx.scene.state || {};
  const currentStep = ctx.scene.state?.step || "unknown";

  // Отслеживаем отмену покупки
  analytics.trackPurchaseCancelled(
    userId,
    username,
    currency,
    amount,
    currentStep,
    "user_cancelled",
  );
  analytics.trackButtonClickWithDetails(userId, username, "buy_cancel", {
    action_type: "cancel_purchase",
    currency: currency,
    step: currentStep,
  });

  // Отслеживаем время, проведённое в процессе
  if (startTime) {
    const timeSpent = Date.now() - startTime;
    analytics.trackStepTime(userId, "purchase_cancelled", currency, timeSpent);
  }

  await ctx.answerCbQuery();
  await ctx.editMessageText("Действие отменено.");
  await ctx.reply("Выберите действие:", mainInlineMenu());
  await ctx.scene.leave();
});

// Обработка force_reply для суммы
buyScene.on("message:text", async (ctx) => {
  logger.debug("buyScene.on message:text", {
    sceneCurrent: ctx.scene?.current?.id || ctx.scene?.current,
    session: ctx.session,
    sceneSession: ctx.scene?.session,
    sceneState: ctx.scene?.state,
    scenesMeta: ctx.session?.__scenes,
    message: ctx.message?.text,
  });
  const { step } = ctx.scene.state || {};
  const { currency } = ctx.session.buy || {};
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
      logger.comment(
        "Курсы получены",
        `BTC/USDT=${priceUsdt}, USDT/RUB=${usdtRub} — считаем промежуточные суммы`,
        { currency },
      );
      if (isRub) {
        // Пользователь ввёл сумму в рублях — пересчитываем в криптовалюту
        cryptoAmount = Math.round((amount / (priceUsdt * usdtRub)) * 1e8) / 1e8;
        totalRub = amount;
      } else {
        cryptoAmount = amount;
        totalRub = Math.round(amount * priceUsdt * usdtRub);
      }
    } catch (error) {
      analytics.trackError(userId, error, { step: "amount", currency, amount });
      await ctx.reply(
        "Ошибка получения курса. Попробуйте позже.",
        mainReplyMenu(isOperator(ctx) || ctx.from.id === 161693997),
      );
      await ctx.reply(
        "Вы возвращены в главное меню.",
        mainInlineMenu(),
        mainReplyMenu(isOperator(ctx) || ctx.from.id === 161693997),
      );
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
    ctx.session.buy = {
      ...ctx.session.buy,
      amount: cryptoAmount,
      priceUsdt,
      usdtRub,
      totalRub,
    };
    ctx.scene.state.step = "pay";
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
        `\nКурс обмена: ${cryptoAmount} ${currency} = ${calcTotalRub(cryptoAmount, priceUsdt, usdtRub, commissionPercent)})`,
      Markup.inlineKeyboard([
        [
          Markup.button.callback(
            `Оплатить по СБП (${calcTotalRub(cryptoAmount, priceUsdt, usdtRub, commissionPercent)} RUB)`,
            "buy_pay",
          ),
        ],
        [Markup.button.callback("Отмена", "buy_cancel")],
      ]),
    );
    return;
  }
  if (step === "wallet") {
    const userId = ctx.from.id;
    const { currency } = ctx.session.buy || {};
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
    ctx.session.buy.wallet = wallet;
    ctx.scene.state.step = "confirm";
    // Отслеживаем ввод кошелька
    analytics.trackPurchaseStep(userId, "wallet_entered", currency, { wallet });
    await ctx.reply(
      `Проверьте данные:\nВалюта: ${ctx.session.buy.currency}\nСумма: ${ctx.session.buy.amount}\nКошелек: ${wallet}\nКурс: ${ctx.session.buy.totalRub} RUB`,
      Markup.inlineKeyboard([
        [Markup.button.callback("Подтвердить", "buy_confirm")],
        [Markup.button.callback("Отмена", "buy_cancel")],
      ]),
    );
    return;
  }
});

// Обработка нажатия "Оплатить по СБП"
buyScene.action("buy_pay", async (ctx) => {
  const userId = ctx.from.id;
  const username = ctx.from.username;
  const { currency } = ctx.session.buy || {};

  // Отслеживаем нажатие кнопки оплаты
  analytics.trackButtonClickWithDetails(userId, username, "buy_pay", {
    action_type: "proceed_to_payment",
    currency: currency,
    step: "pay",
  });
  analytics.trackPurchaseStep(userId, "pay_button_clicked", currency);

  await ctx.answerCbQuery();
  ctx.scene.state.step = "wallet";
  await ctx.editMessageText?.(
    "Скопируйте и отправьте боту свой кошелек " + ctx.session.buy.currency,
  );
  await ctx.reply(
    "Введите адрес кошелька:",
    mainReplyMenu(isOperator(ctx) || ctx.from.id === 161693997),
  );
});

// Обработка нажатия "Подтвердить"
buyScene.action("buy_confirm", async (ctx) => {
  const userId = ctx.from.id;
  const username = ctx.from.username;
  const { currency, amount, wallet, totalRub } = ctx.session.buy;
  const { startTime } = ctx.scene.state || {};

  // Отслеживаем подтверждение покупки
  analytics.trackButtonClickWithDetails(userId, username, "buy_confirm", {
    action_type: "confirm_purchase",
    currency: currency,
    amount: amount,
    totalRub: totalRub,
    step: "confirm",
  });
  analytics.trackPurchaseStep(userId, "confirm_clicked", currency, {
    amount,
    totalRub,
  });

  await ctx.answerCbQuery();
  const operatorUsername = OPERATOR_USERNAME
    ? OPERATOR_USERNAME.replace("@", "")
    : "оператора";
  const userDisplayName = ctx.from?.username
    ? `@${ctx.from.username}`
    : ctx.from?.id
      ? `tg://user?id=${ctx.from.id}`
      : "неизвестно";
  let sent = false;
  try {
    let operatorTarget;

    // Сначала пробуем использовать OPERATOR_CHAT_ID
    if (OPERATOR_CHAT_ID) {
      operatorTarget = OPERATOR_CHAT_ID;
      logger.info(`✅ Используем OPERATOR_CHAT_ID: ${OPERATOR_CHAT_ID}`);
    } else {
      // Если нет chat_id, получаем его по username
      const operatorChatId = await getOperatorChatId(
        operatorUsername,
        BOT_TOKEN,
      );

      if (operatorChatId) {
        operatorTarget = operatorChatId;
      } else if (operatorUsername && operatorUsername !== "оператора") {
        // Если не удалось получить chat_id, используем username
        operatorTarget = `@${operatorUsername}`;
        logger.warn(
          `⚠️ Используем username @${operatorUsername} вместо chat_id`,
        );
      } else {
        throw new Error("OPERATOR_USERNAME не настроен");
      }
    }

    await ctx.telegram.sendMessage(
      operatorTarget,
      `Новая заявка!\nВалюта: ${currency}\nСумма: ${amount}\nКошелек: ${wallet}\nКурс: ${totalRub} RUB\nПользователь: ${userDisplayName}`,
      {
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: "Связаться с клиентом",
                callback_data: `contact_client_${userId}`,
              },
            ],
          ],
        },
      },
    );
    sent = true;
  } catch (e) {
    logger.warn(
      "Не удалось отправить сообщение оператору:",
      e.description || e.message,
    );
    // Отслеживаем ошибку отправки оператору
    analytics.trackError(userId, e, { step: "confirm", currency, amount });
  }

  // Отслеживаем завершение покупки
  if (startTime) {
    const timeSpent = Date.now() - startTime;
    analytics.trackStepTime(userId, "purchase_complete", currency, timeSpent);
  }

  if (sent) {
    // Отслеживаем успешное завершение
    analytics.trackPurchaseComplete(userId, currency, amount, true);
    // Добавляем запись о транзакции
    try {
      // Используем pool из ctx.scene.state или импортированный
      const poolToUse = ctx.scene.state.pool || pool;
      if (poolToUse) {
        await poolToUse.query(
          "INSERT INTO transactions (user_id, amount, currency) VALUES ($1, $2, $3)",
          [userId, amount, currency],
        );
      } else {
        logger.warn(
          "[transactions] Не удалось получить pool для записи транзакции",
        );
      }
    } catch (e) {
      logger.error("[transactions] Ошибка при добавлении транзакции:", e);
    }
    // Сообщаем пользователю, не удаляя предыдущее сообщение и не вызывая главное меню
    await ctx.reply(
      `Ваша заявка отправлена оператору. Ожидайте ответа от @${operatorUsername}.`,
    );
    await ctx.scene.leave();
  } else {
    // Отслеживаем неудачное завершение
    analytics.trackPurchaseComplete(
      userId,
      currency,
      amount,
      false,
      new Error("Не удалось отправить заявку оператору"),
    );
    await ctx.reply(
      "Не удалось отправить заявку оператору. Пожалуйста, свяжитесь с поддержкой или попробуйте позже.",
    );
    await ctx.scene.leave();
  }
});
