import axios from 'axios';
import { COINGECKO_API, RAPIRA_API, CURRENCIES } from './config.js';

/**
 * @param {string} currency
 * @returns {Promise<number>}
 */
export async function getCryptoToUsdt(currency) {
  if (currency === 'USDT') return 1.0;
  try {
    const resp = await axios.get(COINGECKO_API, {
      params: { ids: CURRENCIES[currency], vs_currencies: 'usd' },
      timeout: 10000,
    });
    return Number(resp.data[CURRENCIES[currency]].usd);
  } catch (err) {
    console.error(`[getCryptoToUsdt] Ошибка получения курса для ${currency}:`, err);
    throw err;
  }
}

/**
 * @returns {Promise<number>}
 */
export async function getUsdtToRub() {
  try {
    const resp = await axios.get(RAPIRA_API, { timeout: 10000 });
    return Number(resp.data.USDT.RUB.rate);
  } catch (err) {
    console.error('[getUsdtToRub] Ошибка получения курса USDT/RUB:', err);
    throw err;
  }
}

/**
 * @param {string} text
 * @returns {number}
 */
export function validateAmount(text) {
  const value = Number(String(text).replace(',', '.').trim());
  if (!isFinite(value) || value <= 0) throw new Error('Некорректная сумма');
  return value;
}

/**
 * @param {number} amount
 * @param {number} priceUsdt
 * @param {number} usdtRub
 * @param {number} percent
 * @returns {number}
 */
export function calcTotalRub(amount, priceUsdt, usdtRub, percent) {
  return Math.round(amount * priceUsdt * usdtRub * (1 + percent) * 100) / 100;
} 