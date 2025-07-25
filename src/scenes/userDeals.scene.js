import { Scenes } from "telegraf";
// import analytics from "../analytics.js"; // УДАЛЕНО
import { sendMainMenu } from "../utils/send-main-menu.js";

// Заглушка для analytics (аналитика удалена)
const analytics = {
  trackUserEventWithDetails: () => {},
};

import {
  userDealsList,
  userDealsStats,
  userDealView,
  userDealPaid,
  userDealCancel,
  userDealsBack,
  userDealsMainMenu,
} from "../actions/userDealsActions.js";

export const userDealsScene = new Scenes.BaseScene("user_deals");

// Вход в сцену пользователя
userDealsScene.enter(async (ctx) => {
  const userId = ctx.from.id;
  const username = ctx.from.username;
  analytics.trackUserEventWithDetails("user_deals_entered", userId, username, {
    action_type: "view_deals",
    step: "enter",
  });
  await ctx.reply("💰 Ваши сделки", {
    reply_markup: {
      inline_keyboard: [
        [{ text: "📋 Мои сделки", callback_data: "user_deals_list" }],
        [{ text: "📊 Статистика", callback_data: "user_deals_stats" }],
        [{ text: "🏠 Главное меню", callback_data: "main_menu" }],
      ],
    },
  });
});

// Список сделок пользователя с пагинацией
userDealsScene.action(/^user_deals_list(_page_(\d+))?$/, userDealsList);

// Статистика сделок пользователя
userDealsScene.action("user_deals_stats", userDealsStats);

// Просмотр деталей сделки
userDealsScene.action(/^user_deal_view_(\d+)$/, userDealView);

// Подтверждение оплаты пользователем
userDealsScene.action(/^user_deal_paid_(\d+)$/, userDealPaid);

// Отмена сделки пользователем
userDealsScene.action(/^user_deal_cancel_(\d+)$/, userDealCancel);

// Возврат в главное меню сделок
userDealsScene.action("user_deals_back", userDealsBack);

// Возврат в главное меню
userDealsScene.action("main_menu", userDealsMainMenu);

// Обработка текстовых сообщений
userDealsScene.on("message:text", async (ctx) => {
  const text = ctx.message.text;
  if (text === "🏠 Главное меню") {
    await ctx.scene.leave();
    await sendMainMenu(ctx);
    return;
  }
  await ctx.reply("Используйте кнопки для навигации по вашим сделкам.");
});
