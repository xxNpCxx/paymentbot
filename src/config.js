import dotenv from 'dotenv';
dotenv.config();

export const BOT_TOKEN = process.env.BOT_TOKEN;
export const OPERATOR_USERNAME = process.env.OPERATOR_USERNAME;
export const OPERATOR_CHAT_ID = process.env.OPERATOR_CHAT_ID;
export const NEWS_CHANNEL = process.env.NEWS_CHANNEL;
export const RAPIRA_API = 'https://api.rapira.net/open/market/rates';
export const COINGECKO_API = 'https://api.coingecko.com/api/v3/simple/price';
export const COINGECKO_API_KEY = process.env.COINGECKO_API_KEY;

export const CURRENCIES = {
  BTC: 'bitcoin',
  XMR: 'monero',
  LTC: 'litecoin',
  USDT: 'tether',
  ETH: 'ethereum',
};

export const PERCENT = 0.2; // 20% 