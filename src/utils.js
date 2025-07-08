import axios from 'axios';
import { COINGECKO_API, RAPIRA_API, CURRENCIES, COINGECKO_API_KEY } from './config.js';

// --- Кэш и блокировки для CoinGecko ---
const coingeckoCache = {};
let coingeckoAllCache = null;
let coingeckoAllCacheTs = 0;
let coingeckoAllLock = null;
const COINGECKO_TTL = 30 * 1000; // 30 секунд

/**
 * Получить курсы всех валют к USDT одним запросом
 * @returns {Promise<Object>} { BTC: 12345, ETH: 2345, ... }
 */
export async function getAllCryptoToUsdt() {
  const now = Date.now();
  if (coingeckoAllCache && now - coingeckoAllCacheTs < COINGECKO_TTL) {
    return coingeckoAllCache;
  }
  if (coingeckoAllLock) {
    return coingeckoAllLock;
  }
  const url = COINGECKO_API;
  // Формируем symbols из тикеров (BTC, ETH, LTC, XMR, USDT)
  const symbols = Object.keys(CURRENCIES).map(s => s.toLowerCase()).join(',');
  const params = { vs_currencies: 'usd', symbols };
  const headers = {
    'accept': 'application/json',
    'x-cg-demo-api-key': COINGECKO_API_KEY,
  };
  const promise = (async () => {
    try {
      const resp = await axios.get(url, { params, headers, timeout: 10000 });
      // resp.data = { btc: { usd: ... }, eth: { usd: ... }, ... }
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
      coingeckoAllLock = null;
    }
  })();
  coingeckoAllLock = promise;
  return promise;
}

/**
 * Получить курс одной валюты к USDT (использует общий кеш)
 * @param {string} currency
 * @returns {Promise<number>}
 */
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

/**
 * Получить chat_id пользователя по username
 * @param {string} username - username без @
 * @param {string} botToken - токен бота
 * @returns {Promise<number|null>}
 */
export async function getChatIdByUsername(username, botToken) {
  try {
    const url = `https://api.telegram.org/bot${botToken}/getChat?chat_id=@${username}`;
    const response = await axios.get(url);
    if (response.data.ok && response.data.result) {
      console.log(`✅ Получен chat_id для @${username}: ${response.data.result.id}`);
      return response.data.result.id;
    }
    console.warn(`❌ Не удалось получить chat_id для @${username}: ответ не содержит result`);
    return null;
  } catch (error) {
    if (error.response?.status === 400) {
      console.warn(`❌ Username @${username} не найден или не является пользователем`);
    } else {
      console.warn(`❌ Ошибка при получении chat_id для @${username}:`, error.message);
    }
    return null;
  }
}

/**
 * Получить chat_id оператора по username
 * @param {string} operatorUsername - username оператора
 * @param {string} botToken - токен бота
 * @returns {Promise<number|null>}
 */
export async function getOperatorChatId(operatorUsername, botToken) {
  if (!operatorUsername || operatorUsername === 'оператора') {
    console.warn('❌ OPERATOR_USERNAME не настроен или равен "оператора"');
    return null;
  }
  const username = operatorUsername.replace('@', '');
  console.log(`🔍 Получаем chat_id для оператора @${username}...`);
  return await getChatIdByUsername(username, botToken);
}

// --- Реферальная система (lowdb) ---
import { Low } from 'lowdb'
import { JSONFile } from 'lowdb/node'
import path from 'path'
import fs from 'fs'

const REFERRALS_PATH = path.resolve('data', 'referrals.json')

let db = null

export async function initReferralsDb() {
  if (!fs.existsSync(REFERRALS_PATH)) {
    fs.mkdirSync(path.dirname(REFERRALS_PATH), { recursive: true })
    fs.writeFileSync(REFERRALS_PATH, '{}')
    console.log('[referrals] Файл referrals.json не найден, создан новый пустой')
  }
  db = new Low(new JSONFile(REFERRALS_PATH), {}) // <--- defaultData для lowdb v6+
  await db.read()
  if (!db.data) db.data = {}
}

export async function addReferral(referrerId, referredId) {
  if (!db) await initReferralsDb()
  if (referrerId === referredId) return false // самореферал
  await db.read()
  if (!db.data[referrerId]) db.data[referrerId] = []
  if (!db.data[referrerId].includes(referredId)) {
    db.data[referrerId].push(referredId)
    await db.write()
    return true
  }
  return false
}

export async function getReferralCount(referrerId) {
  if (!db) await initReferralsDb()
  await db.read()
  return Array.isArray(db.data[referrerId]) ? db.data[referrerId].length : 0
}

export function getReferralLink(botUsername, userId) {
  return `https://t.me/${botUsername}?start=${userId}`
}

// Для будущей миграции на MongoDB: все функции используют простую структуру { referrerId: [referredId, ...] } 