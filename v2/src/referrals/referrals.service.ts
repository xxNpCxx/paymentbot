import { Inject, Injectable, Logger } from '@nestjs/common';
import { PG_POOL } from '../database/database.module';
import { Pool } from 'pg';

@Injectable()
export class ReferralsService {
  private readonly logger = new Logger(ReferralsService.name);

  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async addReferral(referrerId: number, referredId: number): Promise<boolean> {
    if (referrerId === referredId) return false;
    try {
      // Создаем многоуровневые реферальные связи
      await this.pool.query(
        'SELECT create_multi_level_referrals($1, $2)',
        [referrerId, referredId],
      );
      
      // Также добавляем в старую таблицу для совместимости
      await this.pool.query(
        'INSERT INTO referrals (referrer_id, referred_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [referrerId, referredId],
      );
      
      this.logger.log(`[referrals] Created multi-level referral: ${referrerId} -> ${referredId}`);
      return true;
    } catch (err) {
      this.logger.error('[referrals] addReferral error:', err);
      return false;
    }
  }

  async getReferralCount(referrerId: number): Promise<number> {
    const res = await this.pool.query('SELECT COUNT(*) FROM referrals WHERE referrer_id = $1', [referrerId]);
    return Number(res.rows[0].count);
  }

  getReferralLink(botUsername: string, userId: number): string {
    const username = (botUsername || 'paymeeasy_bot').replace('@', '');
    return `https://t.me/${username}?start=${userId}`;
  }
}


