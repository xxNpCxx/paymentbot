import axios from 'axios';
import { COINGECKO_API, RAPIRA_API, CURRENCIES } from './config.js';

// --- Кэш и блокировки для CoinGecko ---
const coingeckoCache = {};
const coingeckoLocks = {};
const COINGECKO_TTL = 30 * 1000; // 30 секунд

/**
 * @param {string} currency
 * @returns {Promise<number>}
 */
export async function getCryptoToUsdt(currency) {
  if (currency === 'USDT') return 1.0;
  const cacheKey = currency;
  const now = Date.now();
  // Проверка кэша
  if (
    coingeckoCache[cacheKey] &&
    now - coingeckoCache[cacheKey].ts < COINGECKO_TTL
  ) {
    return coingeckoCache[cacheKey].value;
  }
  // Если уже есть активный запрос — ждем его
  if (coingeckoLocks[cacheKey]) {
    return coingeckoLocks[cacheKey];
  }
  // Новый запрос
  const url = COINGECKO_API;
  const params = { ids: CURRENCIES[currency], vs_currencies: 'usd' };
  const headers = {};
  const promise = (async () => {
    try {
      const resp = await axios.get(url, { params, headers, timeout: 10000 });
      const value = Number(resp.data[CURRENCIES[currency]].usd);
      coingeckoCache[cacheKey] = { value, ts: Date.now() };
      return value;
    } catch (err) {
      if (err.response) {
        console.log(JSON.stringify({
          type: 'coingecko_error',
          url,
          headers,
          params,
          status: err.response.status,
          data: err.response.data
        }));
      } else {
        console.log(JSON.stringify({
          type: 'coingecko_error',
          url,
          headers,
          params,
          error: err.message
        }));
      }
      throw err;
    } finally {
      delete coingeckoLocks[cacheKey];
    }
  })();
  coingeckoLocks[cacheKey] = promise;
  return promise;
}

// --- Кэш и блокировка для Rapira ---
let rapiraCache = null;
let rapiraCacheTs = 0;
let rapiraLock = null;
const RAPIRA_TTL = 30 * 1000; // 30 секунд

/**
 * @returns {Promise<number>}
 */
export async function getUsdtToRub() {
  const now = Date.now();
  if (rapiraCache && now - rapiraCacheTs < RAPIRA_TTL) {
    return rapiraCache;
  }
  if (rapiraLock) {
    return rapiraLock;
  }
  const url = RAPIRA_API;
  const headers = {};
  const promise = (async () => {
    try {
      const resp = await axios.get(url, { headers, timeout: 10000 });
      // Новый формат: resp.data.data — массив объектов, ищем symbol === 'USDT/RUB'
      const arr = resp.data && resp.data.data;
      const usdtRub = Array.isArray(arr) ? arr.find(x => x.symbol === 'USDT/RUB') : null;
      if (!usdtRub || typeof usdtRub.askPrice !== 'number') {
        console.log(JSON.stringify({
          type: 'rapira_error',
          url,
          headers,
          data: resp.data,
          error: 'USDT/RUB not found or invalid structure'
        }));
        throw new Error('Некорректный ответ Rapira (нет курса USDT/RUB)');
      }
      const value = Number(usdtRub.askPrice);
      rapiraCache = value;
      rapiraCacheTs = Date.now();
      return value;
    } catch (err) {
      if (err.response) {
        console.log(JSON.stringify({
          type: 'rapira_error',
          url,
          headers,
          status: err.response.status,
          data: err.response.data
        }));
      } else {
        console.log(JSON.stringify({
          type: 'rapira_error',
          url,
          headers,
          error: err.message
        }));
      }
      throw err;
    } finally {
      rapiraLock = null;
    }
  })();
  rapiraLock = promise;
  return promise;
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

export function __resetUsdtToRubCache() {
  rapiraCache = null;
  rapiraCacheTs = 0;
  rapiraLock = null;
} 