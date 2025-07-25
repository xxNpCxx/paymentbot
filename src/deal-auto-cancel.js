import { getExpiredDeals, cancelDeal } from "./pg/deals.pg.js";
import { BOT_TOKEN } from "./config.js";
import { Telegraf } from "telegraf";
import { logger } from "./utils/logger.js";

const bot = new Telegraf(BOT_TOKEN);

// Функция для проверки и отмены просроченных сделок
export async function checkAndCancelExpiredDeals() {
  try {
    logger.info("[auto-cancel] Проверка просроченных сделок...");

    const expiredDeals = await getExpiredDeals();

    if (expiredDeals.length === 0) {
      logger.info("[auto-cancel] Просроченных сделок не найдено");
      return;
    }

    logger.info(
      `[auto-cancel] Найдено ${expiredDeals.length} просроченных сделок`,
    );

    for (const deal of expiredDeals) {
      try {
        // Отменяем сделку
        await cancelDeal(
          deal.id,
          "system",
          "Автоотмена: превышено время ожидания",
        );

        // Уведомляем клиента
        await bot.telegram.sendMessage(
          deal.user_id,
          `⏰ Сделка #${deal.id} автоматически отменена.\n\n` +
            `Причина: превышено время ожидания (15 минут).\n` +
            `Если вы уже оплатили, обратитесь к оператору.`,
        );

        // Уведомляем оператора, если он был назначен
        if (deal.operator_id) {
          await bot.telegram.sendMessage(
            deal.operator_id,
            `⏰ Сделка #${deal.id} автоматически отменена.\n\n` +
              `Причина: превышено время ожидания (15 минут).\n` +
              `Пользователь: ${deal.user_id}`,
          );
        }

        logger.info(`[auto-cancel] Сделка #${deal.id} отменена`);
      } catch (error) {
        logger.error(`[auto-cancel] Ошибка отмены сделки #${deal.id}:`, error);
      }
    }

    logger.info("[auto-cancel] Проверка завершена");
  } catch (error) {
    logger.error("[auto-cancel] Ошибка проверки просроченных сделок:", error);
  }
}

// Запуск периодической проверки (каждые 5 минут)
export function startAutoCancelScheduler() {
  logger.info("[auto-cancel] Запуск планировщика автоотмены...");

  // Первая проверка через 1 минуту после запуска
  setTimeout(checkAndCancelExpiredDeals, 60 * 1000);

  // Затем каждые 5 минут
  setInterval(checkAndCancelExpiredDeals, 5 * 60 * 1000);

  logger.info("[auto-cancel] Планировщик запущен (проверка каждые 5 минут)");
}

// Функция для ручной проверки (для тестирования)
export async function manualCheck() {
  logger.info("[auto-cancel] Ручная проверка...");
  await checkAndCancelExpiredDeals();
}
