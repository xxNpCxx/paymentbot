import { sendMainMenu } from "../utils/send-main-menu.js";

export function registerGlobalReplyHandlers(bot) {
  // Глобальный обработчик для '🏠 Главное меню'
  bot.hears(["🏠 Главное меню", "Главное меню"], async (ctx) => {
    if (ctx.scene && ctx.scene.current) {
      await ctx.scene.leave();
    }
    if (ctx.session) {
      ctx.session = {};
    }
    await sendMainMenu(ctx);
  });

  // Глобальный обработчик для '👨‍💼 Панель управления'
  bot.hears(["👨‍💼 Панель управления", "Панель управления"], async (ctx) => {
    if (ctx.scene && ctx.scene.current) {
      await ctx.scene.leave();
    }
    if (ctx.session) {
      ctx.session = {};
    }
    // Входим в сцену оператора (если есть права)
    await ctx.scene.enter("operator");
  });
}
