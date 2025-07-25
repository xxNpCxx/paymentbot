import { sendMainMenu } from "../utils/send-main-menu.js";
import { logger } from "../utils/logger.js";

export async function handleBlockUser(ctx, pool) {
  const text = ctx.message.text.trim();
  const userId = parseInt(text);
  if (isNaN(userId)) {
    await ctx.reply("❌ Неверный ID пользователя. Попробуйте снова:");
    return;
  }
  try {
    const client = await pool.connect();
    await client.query(
      "UPDATE users SET is_blocked = true WHERE telegram_id = $1",
      [userId],
    );
    client.release();
    await ctx.reply(`✅ Пользователь ${userId} заблокирован`);
    await ctx.scene.leave();
    await sendMainMenu(ctx);
  } catch (e) {
    logger.error("[FSM] Ошибка блокировки:", e);
    await ctx.reply("❌ Ошибка блокировки");
  }
  delete ctx.scene.session.blockingUser;
}

export async function handleUnblockUser(ctx, pool) {
  const text = ctx.message.text.trim();
  const userId = parseInt(text);
  if (isNaN(userId)) {
    await ctx.reply("❌ Неверный ID пользователя. Попробуйте снова:");
    return;
  }
  try {
    const client = await pool.connect();
    await client.query(
      "UPDATE users SET is_blocked = false WHERE telegram_id = $1",
      [userId],
    );
    client.release();
    await ctx.reply(`✅ Пользователь ${userId} разблокирован`);
    await ctx.scene.leave();
    await sendMainMenu(ctx);
  } catch (e) {
    logger.error("[FSM] Ошибка разблокировки:", e);
    await ctx.reply("❌ Ошибка разблокировки");
  }
  delete ctx.scene.session.unblockingUser;
}
