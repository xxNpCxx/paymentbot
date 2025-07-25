import { logger } from "../utils/logger.js";

export function registerStartCommand(bot, handleStart) {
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
}
