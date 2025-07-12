import dotenv from 'dotenv';
import { Pool } from 'pg';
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
  LTC: 'litecoin'
};

export const PERCENT = 0.2; // 20% 

// Создаем и экспортируем pool для использования в других модулях
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
}); 