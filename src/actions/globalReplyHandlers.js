import { sendMainMenu } from "../utils/send-main-menu.js";

export function registerGlobalReplyHandlers(bot) {
  // Глобальный обработчик для '🏠 Главное меню'
  bot.hears(["🏠 Главное меню", "Главное меню"], async (ctx) => {
    console.log(
      "🏠 [CRITICAL] Главное меню нажато! Scene:",
      ctx.scene?.current?.id,
      "Session:",
      ctx.session,
    );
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
    console.log(
      "👨‍💼 [CRITICAL] Панель управления нажата! Scene:",
      ctx.scene?.current?.id,
      "Session:",
      ctx.session,
    );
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
