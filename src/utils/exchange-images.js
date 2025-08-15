/**
 * Утилита для отправки картинок на разных этапах обмена
 */

/**
 * Отправляет картинку начала обмена
 * @param {Object} ctx - Контекст Telegraf
 * @param {string} currency - Валюта обмена
 * @param {string} amount - Сумма
 * @param {string} fiatAmount - Сумма в рублях
 */
export async function sendExchangeStartImage(ctx, currency, amount, fiatAmount) {
  try {
    // Если есть картинка exchange_start.jpg, отправляем её
    await ctx.replyWithPhoto(
      { source: 'v2/images/exchange_start.jpg' },
      {
        caption: `🚀 Начинаем обмен!\n\n` +
                `💎 Валюта: ${currency}\n` +
                `💰 Сумма: ${amount} ${currency}\n` +
                `💵 Стоимость: ${fiatAmount} RUB\n\n` +
                `⏳ Ожидайте инструкции по оплате...`,
        parse_mode: 'Markdown'
      }
    );
  } catch {
    // Если картинки нет, отправляем текстовое сообщение
    console.log('[EXCHANGE] Картинка exchange_start.jpg не найдена, отправляем текст');
    await ctx.reply(
      `🚀 Начинаем обмен!\n\n` +
      `💎 Валюта: ${currency}\n` +
      `💰 Сумма: ${amount} ${currency}\n` +
      `💵 Стоимость: ${fiatAmount} RUB\n\n` +
      `⏳ Ожидайте инструкции по оплате...`
    );
  }
}

/**
 * Отправляет картинку завершения обмена
 * @param {Object} ctx - Контекст Telegraf
 * @param {number} dealId - ID сделки
 * @param {string} currency - Валюта обмена
 * @param {string} amount - Сумма
 * @param {string} transactionUrl - Ссылка на транзакцию
 */
export async function sendExchangeCompleteImage(ctx, dealId, currency, amount, transactionUrl) {
  try {
    // Если есть картинка complete-exchange.jpg, отправляем её
    await ctx.replyWithPhoto(
      { source: 'v2/images/complete-exchange.jpg' },
      {
        caption: `🎉 Обмен завершен!\n\n` +
                `✅ Сделка #${dealId}\n` +
                `💎 Валюта: ${currency}\n` +
                `💰 Сумма: ${amount} ${currency}\n` +
                `🔗 Транзакция: ${transactionUrl}\n\n` +
                `Спасибо за использование нашего сервиса! 🚀`,
        parse_mode: 'Markdown'
      }
    );
  } catch {
    // Если картинки нет, отправляем текстовое сообщение
    console.log('[EXCHANGE] Картинка complete-exchange.jpg не найдена, отправляем текст');
    await ctx.reply(
      `🎉 Обмен завершен!\n\n` +
      `✅ Сделка #${dealId}\n` +
      `💎 Валюта: ${currency}\n` +
      `💰 Сумма: ${amount} ${currency}\n` +
      `🔗 Транзакция: ${transactionUrl}\n\n` +
      `Спасибо за использование нашего сервиса! 🚀`
    );
  }
}

/**
 * Отправляет картинку ожидания оплаты
 * @param {Object} ctx - Контекст Telegraf
 * @param {number} dealId - ID сделки
 * @param {string} currency - Валюта обмена
 * @param {string} amount - Сумма
 * @param {string} fiatAmount - Сумма в рублях
 * @param {string} walletAddress - Адрес кошелька
 */
export async function sendPaymentInstructionsImage(ctx, dealId, currency, amount, fiatAmount, walletAddress) {
  try {
    // Если есть картинка payment-instructions.jpg, отправляем её
    await ctx.replyWithPhoto(
      { source: 'payment-instructions.jpg' },
      {
        caption: `💳 Инструкции по оплате\n\n` +
                `📋 Сделка #${dealId}\n` +
                `💎 Валюта: ${currency}\n` +
                `💰 Сумма: ${amount} ${currency}\n` +
                `💵 Стоимость: ${fiatAmount} RUB\n` +
                `👛 Кошелек: \`${walletAddress}\`\n\n` +
                `⚠️ Внимание: оплатите точно указанную сумму!`,
        parse_mode: 'Markdown'
      }
    );
  } catch {
    // Если картинки нет, отправляем текстовое сообщение
    console.log('[EXCHANGE] Картинка payment-instructions.jpg не найдена, отправляем текст');
    await ctx.reply(
      `💳 Инструкции по оплате\n\n` +
      `📋 Сделка #${dealId}\n` +
      `💎 Валюта: ${currency}\n` +
      `💰 Сумма: ${amount} ${currency}\n` +
      `💵 Стоимость: ${fiatAmount} RUB\n` +
      `👛 Кошелек: \`${walletAddress}\`\n\n` +
      `⚠️ Внимание: оплатите точно указанную сумму!`,
      { parse_mode: 'Markdown' }
    );
  }
}

/**
 * Отправляет картинку подтверждения оплаты
 * @param {Object} ctx - Контекст Telegraf
 * @param {number} dealId - ID сделки
 */
export async function sendPaymentConfirmationImage(ctx, dealId) {
  try {
    // Если есть картинка payment-confirmed.jpg, отправляем её
    await ctx.replyWithPhoto(
      { source: 'payment-confirmed.jpg' },
      {
        caption: `✅ Оплата подтверждена!\n\n` +
                `📋 Сделка #${dealId}\n` +
                `⏳ Ожидайте завершения обмена...\n\n` +
                `Оператор проверит оплату и отправит криптовалюту.`,
        parse_mode: 'Markdown'
      }
    );
  } catch {
    // Если картинки нет, отправляем текстовое сообщение
    console.log('[EXCHANGE] Картинка payment-confirmed.jpg не найдена, отправляем текст');
    await ctx.reply(
      `✅ Оплата подтверждена!\n\n` +
      `📋 Сделка #${dealId}\n` +
      `⏳ Ожидайте завершения обмена...\n\n` +
      `Оператор проверит оплату и отправит криптовалюту.`
    );
  }
}
