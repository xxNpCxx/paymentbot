import axios from 'axios';
import { COINGECKO_API, RAPIRA_API, CURRENCIES, COINGECKO_API_KEY } from './config.js';

// --- Кэш и блокировки для CoinGecko ---
const coingeckoCache = {};
let coingeckoAllCache = null;
let coingeckoAllCacheTs = 0;
let coingeckoAllLock = null;
const COINGECKO_TTL = 30 * 1000; // 30 секунд

export async function getAllCryptoToUsdt() {
  const now = Date.now();
  if (coingeckoAllCache && now - coingeckoAllCacheTs < COINGECKO_TTL) {
    return coingeckoAllCache;
  }
  if (coingeckoAllLock) {
    return coingeckoAllLock;
  }
  const url = COINGECKO_API;
  const symbols = Object.keys(CURRENCIES).map(s => s.toLowerCase()).join(',');
  const params = { vs_currencies: 'usd', symbols };
  const headers = {
    'accept': 'application/json',
    'x-cg-demo-api-key': COINGECKO_API_KEY,
  };
  const promise = (async () => {
    try {
      const resp = await axios.get(url, { params, headers, timeout: 10000 });
      const result = {};
      for (const key of Object.keys(CURRENCIES)) {
        const symbol = key.toLowerCase();
        if (resp.data[symbol] && typeof resp.data[symbol].usd === 'number') {
          result[key] = Number(resp.data[symbol].usd);
        }
      }
      coingeckoAllCache = result;
      coingeckoAllCacheTs = Date.now();
      return result;
    } catch (err) {
      throw err;
    } finally {
      coingeckoAllLock = null;
    }
  })();
  coingeckoAllLock = promise;
  return promise;
}

export async function getCryptoToUsdt(currency) {
  if (currency === 'USDT') return 1.0;
  const all = await getAllCryptoToUsdt();
  if (!all[currency]) throw new Error('Нет курса для ' + currency);
  return all[currency];
}

// --- Кэш и блокировка для Rapira ---
let rapiraCache = null;
let rapiraCacheTs = 0;
let rapiraLock = null;
const RAPIRA_TTL = 30 * 1000; // 30 секунд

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
      const arr = resp.data && resp.data.data;
      const usdtRub = Array.isArray(arr) ? arr.find(x => x.symbol === 'USDT/RUB') : null;
      if (!usdtRub || typeof usdtRub.askPrice !== 'number') {
        throw new Error('Некорректный ответ Rapira (нет курса USDT/RUB)');
      }
      const value = Number(usdtRub.askPrice);
      rapiraCache = value;
      rapiraCacheTs = Date.now();
      return value;
    } catch (err) {
      throw err;
    } finally {
      rapiraLock = null;
    }
  })();
  rapiraLock = promise;
  return promise;
}

export function validateAmount(text) {
  const value = Number(String(text).replace(',', '.').trim());
  if (!isFinite(value) || value <= 0) throw new Error('Некорректная сумма');
  return value;
}

export function calcTotalRub(amount, priceUsdt, usdtRub, percent) {
  return Math.round(amount * priceUsdt * usdtRub * (1 + percent) * 100) / 100;
} 