import { Inject, Injectable } from '@nestjs/common';
import axios from 'axios';
import { REDIS_TOKEN } from '../redis/redis.module';
import Redis from 'ioredis';

@Injectable()
export class PricingService {
  constructor(@Inject(REDIS_TOKEN) private readonly redis: Redis) {}
  private coingeckoCache: Record<string, number> | null = null;
  private coingeckoTs = 0;
  private readonly COINGECKO_TTL = 30_000;

  async getCryptoToUsdt(symbol: string): Promise<number> {
    const all = await this.getAllCryptoToUsdt();
    if (!all[symbol]) throw new Error(`Нет курса для ${symbol}`);
    return all[symbol];
  }

  private async getAllCryptoToUsdt(): Promise<Record<string, number>> {
    const now = Date.now();
    if (this.coingeckoCache && now - this.coingeckoTs < this.COINGECKO_TTL) return this.coingeckoCache;
    
    // Попробуем взять из Redis
    const redisKey = 'price:coingecko:BTC_LTC_USD';
    if (this.redis) {
      const cached = await this.redis.get(redisKey);
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          this.coingeckoCache = parsed;
          this.coingeckoTs = now;
          return parsed;
        } catch {
          // Игнорируем ошибки парсинга
        }
      }
    }
    
    const url = 'https://api.coingecko.com/api/v3/simple/price';
    // CoinGecko ожидает ids проектов, а не тикеры
    const ids = ['bitcoin', 'litecoin'];
    const params = { vs_currencies: 'usd', ids: ids.join(',') };
    const headers: Record<string, string> = {};
    
    try {
      const { data } = await axios.get(url, { params, headers, timeout: 10_000 });
      const result: Record<string, number> = {};
      if (typeof data.bitcoin?.usd === 'number') result['BTC'] = Number(data.bitcoin.usd);
      if (typeof data.litecoin?.usd === 'number') result['LTC'] = Number(data.litecoin.usd);
      this.coingeckoCache = result;
      this.coingeckoTs = Date.now();
      if (this.redis) await this.redis.set(redisKey, JSON.stringify(result), 'EX', Math.floor(this.COINGECKO_TTL / 1000));
      return result;
    } catch (e: any) {
      console.warn(`[PricingService] Ошибка при получении курсов CoinGecko:`, e.message);
      
      // Обработка ошибки 429 (Too Many Requests)
      if (e.response?.status === 429) {
        console.warn('[PricingService] Превышен лимит запросов к CoinGecko API (429). Используем кеш.');
        
        // Если есть кеш, возвращаем его
        if (this.coingeckoCache) {
          console.log('[PricingService] Возвращаем кешированные курсы из памяти');
          return this.coingeckoCache;
        }
        
        // Если нет кеша в памяти, пробуем Redis
        if (this.redis) {
          const cached = await this.redis.get(redisKey);
          if (cached) {
            try {
              const parsed = JSON.parse(cached);
              console.log('[PricingService] Возвращаем кешированные курсы из Redis');
              return parsed;
            } catch {
              console.warn('[PricingService] Ошибка парсинга кеша из Redis');
            }
          }
        }
        
        // Если ничего нет, возвращаем дефолтные курсы
        console.warn('[PricingService] Нет кеша, возвращаем дефолтные курсы');
        const fallbackRates = { 'BTC': 50000, 'LTC': 100 }; // Примерные курсы
        return fallbackRates;
      }
      
      // Для других ошибок также используем fallback
      if (this.coingeckoCache) {
        console.log('[PricingService] Возвращаем кешированные курсы при ошибке');
        return this.coingeckoCache;
      }
      
      // Если ничего нет, возвращаем дефолтные курсы
      console.warn('[PricingService] Нет кеша, возвращаем дефолтные курсы');
      const fallbackRates = { 'BTC': 50000, 'LTC': 100 }; // Примерные курсы
      return fallbackRates;
    }
  }

  private rapiraCache: number | null = null;
  private rapiraTs = 0;
  private readonly RAPIRA_TTL = 30_000;
  
  async getUsdtToRub(): Promise<number> {
    const now = Date.now();
    if (this.rapiraCache && now - this.rapiraTs < this.RAPIRA_TTL) return this.rapiraCache;
    
    const redisKey = 'price:rapira:USDT_RUB';
    if (this.redis) {
      const cached = await this.redis.get(redisKey);
      if (cached) {
        const val = Number(cached);
        if (!Number.isNaN(val)) {
          this.rapiraCache = val;
          this.rapiraTs = now;
          return val;
        }
      }
    }
    
    const url = 'https://api.rapira.net/open/market/rates';
    try {
      const { data } = await axios.get(url, { timeout: 10_000 });
      const arr = data && data.data;
      const usdt = Array.isArray(arr) ? arr.find((x: { symbol: string; askPrice: number }) => x.symbol === 'USDT/RUB') : null;
      if (!usdt || typeof usdt.askPrice !== 'number') throw new Error('Некорректный ответ Rapira');
      this.rapiraCache = Number(usdt.askPrice);
      this.rapiraTs = Date.now();
      if (this.redis) await this.redis.set(redisKey, String(this.rapiraCache), 'EX', Math.floor(this.RAPIRA_TTL / 1000));
      return this.rapiraCache;
    } catch (e: any) {
      console.warn(`[PricingService] Ошибка при получении курса USDT/RUB:`, e.message);
      
      // Если есть кеш, возвращаем его
      if (this.rapiraCache) {
        console.log('[PricingService] Возвращаем кешированный курс USDT/RUB из памяти');
        return this.rapiraCache;
      }
      
      // Если нет кеша в памяти, пробуем Redis
      if (this.redis) {
        const cached = await this.redis.get(redisKey);
        if (cached) {
          const val = Number(cached);
          if (!Number.isNaN(val)) {
            console.log('[PricingService] Возвращаем кешированный курс USDT/RUB из Redis');
            return val;
          }
        }
      }
      
      // Если ничего нет, возвращаем дефолтный курс
      console.warn('[PricingService] Нет кеша, возвращаем дефолтный курс USDT/RUB');
      return 100; // Примерный курс 1 USDT = 100 RUB
    }
  }

  calcTotalRub(amount: number, priceUsdt: number, usdtRub: number, percent: number): number {
    return Math.round(amount * priceUsdt * usdtRub * (1 + percent) * 100) / 100;
  }
}


