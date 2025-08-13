import axios from "axios";
import {
  COINGECKO_API,
  RAPIRA_API,
  CURRENCIES,
  COINGECKO_API_KEY,
} from "./config.js";

// --- Кэш и блокировки для CoinGecko ---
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
  const symbols = Object.keys(CURRENCIES)
    .map((s) => s.toLowerCase())
    .join(",");
  const params = { vs_currencies: "usd", symbols };
  const headers = {
    accept: "application/json",
    "x-cg-demo-api-key": COINGECKO_API_KEY,
  };
  const promise = (async () => {
    try {
      const resp = await axios.get(url, { params, headers, timeout: 10000 });
      const result = {};
      for (const key of Object.keys(CURRENCIES)) {
        const symbol = key.toLowerCase();
        if (resp.data[symbol] && typeof resp.data[symbol].usd === "number") {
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
  if (currency === "USDT") return 1.0;
  const all = await getAllCryptoToUsdt();
  if (!all[currency]) throw new Error("Нет курса для " + currency);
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
      const usdtRub = Array.isArray(arr)
        ? arr.find((x) => x.symbol === "USDT/RUB")
        : null;
      if (!usdtRub || typeof usdtRub.askPrice !== "number") {
        throw new Error("Некорректный ответ Rapira (нет курса USDT/RUB)");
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
  const value = Number(String(text).replace(",", ".").trim());
  if (!isFinite(value) || value <= 0) throw new Error("Некорректная сумма");
  return value;
}

export function calcTotalRub(amount, priceUsdt, usdtRub, percent) {
  // Наценка Rapira +5% на курс USDT/RUB и наценка percent (например, 0.2 = +20%) на курс BTC/USDT
  const rapiraMarkup = 0.05;
  const adjustedPriceUsdt = priceUsdt * (1 + percent);
  const adjustedUsdtRub = usdtRub * (1 + rapiraMarkup);
  return Math.round(amount * adjustedPriceUsdt * adjustedUsdtRub * 100) / 100;
}

// Валидация адреса кошелька по валюте
export function validateWalletAddress(currency, address) {
  address = String(address).trim();
  switch (currency.toUpperCase()) {
    case "BTC":
      // Legacy (1...), SegWit (3...), Bech32 (bc1...)
      return /^([13][a-km-zA-HJ-NP-Z1-9]{25,34}|bc1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{39,59})$/.test(
        address,
      );
    case "ETH":
    case "USDT": // ERC20 USDT
      return /^0x[a-fA-F0-9]{40}$/.test(address);
    case "TRX":
      // TRC20 USDT и TRX
      return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address);
    case "TON":
      // TON адреса (base64url, обычно 48 символов, могут начинаться с EQ, UQ, ...)
      return /^[A-Za-z0-9_-]{48}$/.test(address);
    case "LTC":
      // Legacy (L...), SegWit (M...), Bech32 (ltc1...)
      return /^([LM3][a-km-zA-HJ-NP-Z1-9]{26,33}|ltc1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{39,59})$/.test(
        address,
      );
    default:
      return false;
  }
}
