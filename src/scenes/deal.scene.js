import { Scenes, Markup } from "telegraf";
import { mainInlineMenu, mainReplyMenu } from "../keyboards.js";
import { isOperator } from "../operator-utils.js";
import analytics from "../analytics.js";
import {
  createDeal,
  getDeal,
  updateDealStatus,
  cancelDeal,
  setDealExpiration,
  DEAL_STATUS,
} from "../pg/deals.pg.js";
import {
  getCryptoToUsdt,
  getUsdtToRub,
  validateAmount,
  calcTotalRub,
  validateWalletAddress,
} from "../crypto-utils.js";
import { getCommissionPercent } from "../utils/settings.pg.js";
import { sendMainMenu } from "../utils/send-main-menu.js";

export const dealScene = new Scenes.BaseScene("deal");

// Вход в сцену: создание новой сделки
dealScene.enter(async (ctx) => {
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

  // Вместо editMessageText отправляем картинку с подписью
  await ctx.replyWithPhoto(
    { source: "src/images/trade_start.jpg" },
    { caption: `Вы выбрали: ${currency}` },
  );

  await ctx.reply(
    `Укажите сумму в ${currency} или же RUB:\nПример: 0.001 или 0,001 или 5030`,
    mainReplyMenu(isOperator(ctx) || ctx.from.id === 161693997),
  );

  ctx.session.deal = { currency };
  ctx.scene.state = { step: "amount", startTime: Date.now() };
});

// Обработка отмены сделки
dealScene.action("deal_cancel", async (ctx) => {
  const userId = ctx.from.id;
  const username = ctx.from.username;
  const { dealId } = ctx.session.deal || {};
  const { startTime } = ctx.scene.state || {};

  // Отслеживаем отмену сделки
  analytics.trackPurchaseCancelled(
    userId,
    username,
    ctx.session.deal?.currency,
    ctx.session.deal?.amount,
    "deal_cancelled",
    "user_cancelled",
  );

  // Отслеживаем время, проведённое в процессе
  if (startTime) {
    const timeSpent = Date.now() - startTime;
    analytics.trackStepTime(
      userId,
      "deal_cancelled",
      ctx.session.deal?.currency,
      timeSpent,
    );
  }

  // Если есть активная сделка, отменяем её
  if (dealId) {
    try {
      await cancelDeal(dealId, "user", "Пользователь отменил сделку");
    } catch (err) {
      console.error("[deal-fsm] Ошибка отмены сделки:", err);
    }
  }

  await ctx.answerCbQuery();
  await ctx.editMessageText("Сделка отменена.");
  await ctx.reply("Выберите действие:", mainInlineMenu());
  ctx.scene.leave();
});

// Обработка текстовых сообщений
dealScene.on("text", async (ctx) => {
  const { step } = ctx.scene.state || {};
  const { currency } = ctx.session.deal || {};

  // Глобальный выход по кнопкам
  if (
    ctx.message.text === "🏠 Главное меню" ||
    ctx.message.text === "Главное меню"
  ) {
    const userId = ctx.from.id;
    const username = ctx.from.username;
    const { dealId } = ctx.session.deal || {};

    // Отслеживаем возврат в главное меню как отмену сделки
    analytics.trackPurchaseCancelled(
      userId,
      username,
      currency,
      ctx.session.deal?.amount,
      "return_to_main_menu",
      "return_to_main_menu",
    );

    // Отменяем активную сделку
    if (dealId) {
      try {
        await cancelDeal(dealId, "user", "Возврат в главное меню");
      } catch (err) {
        console.error("[deal-fsm] Ошибка отмены сделки при возврате:", err);
      }
    }

    await sendMainMenu(ctx);
    return ctx.scene.leave();
  }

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
    analytics.trackPurchaseStep(userId, "wallet_entered", currency, { wallet });

    await ctx.reply(
      `Проверьте данные:\nВалюта: ${ctx.session.deal.currency}\nСумма: ${ctx.session.deal.amount}\nКошелек: ${wallet}\nКурс: ${ctx.session.deal.totalRub} RUB`,
      Markup.inlineKeyboard([
        [Markup.button.callback("Создать сделку", "deal_create")],
        [Markup.button.callback("Отмена", "deal_cancel")],
      ]),
    );
    return;
  }
});

// Создание сделки
dealScene.action("deal_create", async (ctx) => {
  const userId = ctx.from.id;
  const username = ctx.from.username;
  const { currency, amount, wallet, totalRub } = ctx.session.deal;

  analytics.trackButtonClickWithDetails(userId, username, "deal_create", {
    action_type: "create_deal",
    currency: currency,
    amount: amount,
    totalRub: totalRub,
  });

  await ctx.answerCbQuery();

  try {
    // Создаём сделку в базе
    const deal = await createDeal(userId, currency, amount, totalRub, wallet);
    ctx.session.deal.dealId = deal.id;

    // Обновляем статус на OPEN и отправляем оператору
    await updateDealStatus(deal.id, DEAL_STATUS.OPEN);

    // Получаем список всех операторов
    const { getOperatorIds } = await import("../utils/settings.pg.js");
    const operatorIds = await getOperatorIds();
    const userDisplayName = username
      ? `@${username}`
      : userId
        ? `tg://user?id=${userId}`
        : "неизвестно";
    const notifyText =
      `🆕 Новая сделка #${deal.id}!\n\n` +
      `💰 Валюта: ${currency}\n` +
      `💎 Сумма: ${amount} ${currency}\n` +
      `💵 Сумма в RUB: ${totalRub} RUB\n` +
      `👛 Кошелек: ${wallet}\n` +
      `👤 Пользователь: ${userDisplayName}`;
    const notifyMarkup = {
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: "📝 Отправить инструкции",
              callback_data: `deal_send_instructions_${deal.id}`,
            },
          ],
          [
            {
              text: "❌ Отменить сделку",
              callback_data: `deal_operator_cancel_${deal.id}`,
            },
          ],
        ],
      },
    };
    // Явное логирование
    console.log(
      "[deal-fsm] [DEBUG] Создание сделки: userId =",
      userId,
      "operatorIds =",
      operatorIds,
    );
    console.log("[deal-fsm] [DEBUG] notifyText =", notifyText);
    for (const opId of operatorIds) {
      try {
        await ctx.telegram.sendMessage(opId, notifyText, notifyMarkup);
        console.log(
          `[deal-fsm] [DEBUG] Уведомление о создании сделки отправлено оператору ${opId}`,
        );
      } catch (e) {
        console.error(
          `[deal-fsm] [DEBUG] Не удалось отправить уведомление оператору ${opId}:`,
          e.message,
          e,
        );
      }
    }

    await ctx.reply(
      `✅ Сделка #${deal.id} создана!\n\n` +
        `Ожидайте инструкции по оплате от оператора.`,
      Markup.inlineKeyboard([
        [Markup.button.callback("❌ Отменить сделку", "deal_cancel")],
      ]),
    );

    ctx.scene.state.step = "waiting_instructions";
  } catch (err) {
    console.error("[deal-fsm] Ошибка создания сделки:", err);
    analytics.trackError(userId, err, {
      step: "deal_create",
      currency,
      amount,
    });
    await ctx.reply(
      "Ошибка создания сделки. Попробуйте позже.",
      mainInlineMenu(),
      mainReplyMenu(false, ctx.from.id === 161693997),
    );
    ctx.scene.leave();
  }
});

// Продолжение после ввода суммы
dealScene.action("deal_continue", async (ctx) => {
  await ctx.answerCbQuery();
  ctx.scene.state.step = "wallet";
  await ctx.editMessageText?.(
    "Введите адрес кошелька для получения криптовалюты:",
  );
  await ctx.reply(
    "Введите адрес кошелька:",
    mainReplyMenu(isOperator(ctx) || ctx.from.id === 161693997),
  );
});

// Обработка подтверждения оплаты от пользователя
dealScene.action("deal_user_paid", async (ctx) => {
  const userId = ctx.from.id;
  const username = ctx.from.username;
  const { dealId } = ctx.session.deal || {};

  if (!dealId) {
    await ctx.reply("Ошибка: сделка не найдена.", mainInlineMenu());
    return ctx.scene.leave();
  }

  analytics.trackButtonClickWithDetails(userId, username, "deal_user_paid", {
    action_type: "confirm_payment",
    deal_id: dealId,
  });

  await ctx.answerCbQuery();

  try {
    // Обновляем статус сделки
    await updateDealStatus(dealId, DEAL_STATUS.USER_CONFIRM_PAYMENT);
    await setDealExpiration(dealId, 15); // 15 минут на проверку

    // Уведомляем оператора
    const deal = await getDeal(dealId);
    const userDisplayName = username
      ? `@${username}`
      : userId
        ? `tg://user?id=${userId}`
        : "неизвестно";

    // Уведомляем всех операторов о подтверждении оплаты
    const { getOperatorIds } = await import("../utils/settings.pg.js");
    const operatorIds = await getOperatorIds();
    const paidText =
      `💰 Пользователь подтвердил оплату!\n\n` +
      `Сделка #${dealId}\n` +
      `Пользователь: ${userDisplayName}\n` +
      `Сумма: ${deal.crypto_amount} ${deal.currency}\n` +
      `⏰ Время на проверку: 15 минут`;
    const paidMarkup = {
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: "✅ Закрыть сделку",
              callback_data: `deal_complete_${dealId}`,
            },
          ],
          [
            {
              text: "❌ Отменить сделку",
              callback_data: `deal_operator_cancel_${deal.id}`,
            },
          ],
        ],
      },
    };
    // Подробное логирование операторов
    console.log(
      "[deal-fsm] Операторы для рассылки (подтверждение оплаты):",
      operatorIds,
    );
    for (const opId of operatorIds) {
      try {
        await ctx.telegram.sendMessage(opId, paidText, paidMarkup);
        console.log(
          `[deal-fsm] Уведомление о подтверждении оплаты отправлено оператору ${opId}`,
        );
      } catch (e) {
        console.error(
          `[deal-fsm] Не удалось отправить уведомление оператору ${opId}:`,
          e.message,
        );
      }
    }

    await ctx.editMessageText?.(
      `✅ Оплата подтверждена!\n\n` +
        `Ожидайте проверки от оператора.\n` +
        `⏰ Время ожидания: 15 минут`,
    );

    ctx.scene.state.step = "waiting_operator_check";
  } catch (err) {
    console.error("[deal-fsm] Ошибка подтверждения оплаты:", err);
    analytics.trackError(userId, err, {
      step: "deal_user_paid",
      deal_id: dealId,
    });
    await ctx.reply("Ошибка подтверждения оплаты. Попробуйте позже.");
  }
});

// Обработка отмены от пользователя
dealScene.action("deal_user_cancel", async (ctx) => {
  const userId = ctx.from.id;
  const username = ctx.from.username;
  const { dealId } = ctx.session.deal || {};

  if (!dealId) {
    await ctx.reply("Ошибка: сделка не найдена.", mainInlineMenu());
    return ctx.scene.leave();
  }

  analytics.trackButtonClickWithDetails(userId, username, "deal_user_cancel", {
    action_type: "cancel_deal",
    deal_id: dealId,
  });

  await ctx.answerCbQuery();

  try {
    // Отменяем сделку
    await cancelDeal(dealId, "user", "Пользователь отменил сделку");

    // Уведомляем оператора
    const userDisplayName = username
      ? `@${username}`
      : userId
        ? `tg://user?id=${userId}`
        : "неизвестно";

    // Уведомляем всех операторов об отмене сделки
    const { getOperatorIds: getOperatorIdsCancel } = await import(
      "../utils/settings.pg.js"
    );
    const operatorIdsCancel = await getOperatorIdsCancel();
    const cancelText =
      `❌ Сделка отменена пользователем!\n\n` +
      `Сделка #${dealId}\n` +
      `Пользователь: ${userDisplayName}`;
    // Подробное логирование операторов
    console.log(
      "[deal-fsm] Операторы для рассылки (отмена):",
      operatorIdsCancel,
    );
    for (const opId of operatorIdsCancel) {
      try {
        await ctx.telegram.sendMessage(opId, cancelText);
        console.log(
          `[deal-fsm] Уведомление об отмене сделки отправлено оператору ${opId}`,
        );
      } catch (e) {
        console.error(
          `[deal-fsm] Не удалось отправить уведомление оператору ${opId}:`,
          e.message,
        );
      }
    }

    await ctx.editMessageText?.("❌ Сделка отменена.");
    await ctx.reply("Выберите действие:", mainInlineMenu());
    ctx.scene.leave();
  } catch (err) {
    console.error("[deal-fsm] Ошибка отмены сделки:", err);
    analytics.trackError(userId, err, {
      step: "deal_user_cancel",
      deal_id: dealId,
    });
    await ctx.reply("Ошибка отмены сделки. Попробуйте позже.");
  }
});

// Очистка сессии при выходе
dealScene.leave(async (ctx) => {
  if (ctx.scene.session) {
    delete ctx.scene.session.deal;
  }
});
