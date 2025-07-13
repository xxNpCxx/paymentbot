import { getExpiredDeals, cancelDeal, DEAL_STATUS } from './deals.pg.js';
import { BOT_TOKEN } from './config.js';
import { Telegraf } from 'telegraf';

const bot = new Telegraf(BOT_TOKEN);

// Функция для проверки и отмены просроченных сделок
export async function checkAndCancelExpiredDeals() {
  try {
    console.log('[auto-cancel] Проверка просроченных сделок...');
    
    const expiredDeals = await getExpiredDeals();
    
    if (expiredDeals.length === 0) {
      console.log('[auto-cancel] Просроченных сделок не найдено');
      return;
    }
    
    console.log(`[auto-cancel] Найдено ${expiredDeals.length} просроченных сделок`);
    
    for (const deal of expiredDeals) {
      try {
        // Отменяем сделку
        await cancelDeal(deal.id, 'system', 'Автоотмена: превышено время ожидания');
        
        // Уведомляем клиента
        await bot.telegram.sendMessage(
          deal.user_id,
          `⏰ Сделка #${deal.id} автоматически отменена.\n\n` +
          `Причина: превышено время ожидания (15 минут).\n` +
          `Если вы уже оплатили, обратитесь к оператору.`
        );
        
        // Уведомляем оператора, если он был назначен
        if (deal.operator_id) {
          await bot.telegram.sendMessage(
            deal.operator_id,
            `⏰ Сделка #${deal.id} автоматически отменена.\n\n` +
            `Причина: превышено время ожидания (15 минут).\n` +
            `Пользователь: ${deal.user_id}`
          );
        }
        
        console.log(`[auto-cancel] Сделка #${deal.id} отменена`);
        
      } catch (error) {
        console.error(`[auto-cancel] Ошибка отмены сделки #${deal.id}:`, error);
      }
    }
    
    console.log('[auto-cancel] Проверка завершена');
    
  } catch (error) {
    console.error('[auto-cancel] Ошибка проверки просроченных сделок:', error);
  }
}

// Запуск периодической проверки (каждые 5 минут)
export function startAutoCancelScheduler() {
  console.log('[auto-cancel] Запуск планировщика автоотмены...');
  
  // Первая проверка через 1 минуту после запуска
  setTimeout(checkAndCancelExpiredDeals, 60 * 1000);
  
  // Затем каждые 5 минут
  setInterval(checkAndCancelExpiredDeals, 5 * 60 * 1000);
  
  console.log('[auto-cancel] Планировщик запущен (проверка каждые 5 минут)');
}

// Функция для ручной проверки (для тестирования)
export async function manualCheck() {
  console.log('[auto-cancel] Ручная проверка...');
  await checkAndCancelExpiredDeals();
} 