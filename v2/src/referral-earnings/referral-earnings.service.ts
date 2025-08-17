import { Inject, Injectable, Logger } from '@nestjs/common';
import { PG_POOL } from '../database/database.module';
import { SettingsService } from '../settings/settings.service';
import { Pool } from 'pg';

export enum EarningStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  CANCELLED = 'CANCELLED',
}

interface ReferralEarning {
  id: number;
  referrer_id: number;
  deal_id: number;
  deal_amount: number;
  commission_rate: number;
  commission_amount: number;
  currency: string;
  status: EarningStatus;
  created_at: Date;
  paid_at?: Date;
}

interface EarningStats {
  total_earnings: string;
  pending_earnings: string;
  paid_earnings: string;
  pending_amount: string;
  paid_amount: string;
  total_amount: string;
}

interface PendingEarning {
  id: number;
  amount: number;
  referrer_id: number;
}

@Injectable()
export class ReferralEarningsService {
  private readonly logger = new Logger(ReferralEarningsService.name);

  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    private readonly settings: SettingsService,
  ) {}

  async createOnDealSuccess(dealId: number, dealAmount: number, currency: string): Promise<ReferralEarning[]> {
    const dealResult = await this.pool.query('SELECT user_id FROM deals WHERE id = $1', [dealId]);
    if (dealResult.rows.length === 0) throw new Error('Сделка не найдена');
    const userId = dealResult.rows[0].user_id;

    // Используем функцию для создания многоуровневых начислений
    try {
      await this.pool.query(
        'SELECT calculate_multi_level_commission($1, $2, $3)',
        [dealId, dealAmount, currency]
      );
      
      // Получаем созданные начисления
      const result = await this.pool.query(
        'SELECT * FROM referral_earnings WHERE deal_id = $1 ORDER BY commission_amount DESC',
        [dealId]
      );
      
      this.logger.log(`[referral-earnings] Created multi-level commissions for deal ${dealId}: ${result.rows.length} earnings`);
      return result.rows;
    } catch (err) {
      this.logger.error('[referral-earnings] createOnDealSuccess error:', err);
      return [];
    }
  }

  async getEarningByDealId(dealId: number): Promise<ReferralEarning | null> {
    const res = await this.pool.query('SELECT * FROM referral_earnings WHERE deal_id = $1', [dealId]);
    return res.rows[0] || null;
  }

  async cancelEarning(earningId: number, referrerId: number): Promise<ReferralEarning> {
    const res = await this.pool.query(
      `UPDATE referral_earnings 
       SET status = $3
       WHERE id = $1 AND referrer_id = $2 AND status = 'PENDING'
       RETURNING *`,
      [earningId, referrerId, EarningStatus.CANCELLED],
    );
    if (res.rows.length === 0) throw new Error('Начисление не найдено или уже обработано');
    const row = res.rows[0];
    try {
      await this.pool.query(
        `INSERT INTO referral_earning_logs (earning_id, action, actor_user_id, meta)
         VALUES ($1, $2, $3, $4)`,
        [earningId, 'CANCELLED', null, JSON.stringify({ referrerId })],
      );
    } catch (e) {
      this.logger.warn('[referral-earnings] failed to log earning cancel:', (e as Error)?.message);
    }
    return row;
  }

  async getReferralEarnings(referrerId: number, status?: EarningStatus, limit = 50): Promise<ReferralEarning[]> {
    let query = 'SELECT * FROM referral_earnings WHERE referrer_id = $1';
    const values: (number | EarningStatus)[] = [referrerId];
    let idx = 2;
    if (status) {
      query += ` AND status = $${idx++}`;
      values.push(status);
    }
    query += ` ORDER BY created_at DESC LIMIT $${idx}`;
    values.push(limit);
    const res = await this.pool.query(query, values);
    return res.rows;
  }

  async getReferralEarningsStats(referrerId: number): Promise<EarningStats> {
    const res = await this.pool.query(
      `SELECT 
         COUNT(*) as total_earnings,
         COUNT(CASE WHEN status = 'PENDING' THEN 1 END) as pending_earnings,
         COUNT(CASE WHEN status = 'PAID' THEN 1 END) as paid_earnings,
         SUM(CASE WHEN status = 'PENDING' THEN commission_amount ELSE 0 END) as pending_amount,
         SUM(CASE WHEN status = 'PAID' THEN commission_amount ELSE 0 END) as paid_amount,
         SUM(commission_amount) as total_amount
       FROM referral_earnings 
       WHERE referrer_id = $1`,
      [referrerId],
    );
    return res.rows[0];
  }

  /**
   * Получает статистику заработков по уровням рефералов
   */
  async getReferralEarningsByLevel(referrerId: number): Promise<{
    level1: { count: number; amount: number; pending: number };
    level2: { count: number; amount: number; pending: number };
    level3: { count: number; amount: number; pending: number };
  }> {
    try {
      const result = await this.pool.query(
        `SELECT 
           rl.level,
           COUNT(re.id) as earning_count,
           COALESCE(SUM(re.commission_amount), 0) as total_amount,
           COALESCE(SUM(CASE WHEN re.status = 'PENDING' THEN re.commission_amount ELSE 0 END), 0) as pending_amount
         FROM referral_levels rl
         LEFT JOIN referral_earnings re ON rl.referred_id = re.user_id AND re.referrer_id = rl.referrer_id
         WHERE rl.referrer_id = $1
         GROUP BY rl.level
         ORDER BY rl.level`,
        [referrerId]
      );

      const stats = {
        level1: { count: 0, amount: 0, pending: 0 },
        level2: { count: 0, amount: 0, pending: 0 },
        level3: { count: 0, amount: 0, pending: 0 }
      };

      result.rows.forEach(row => {
        const level = row.level;
        if (level === 1) {
          stats.level1 = {
            count: Number(row.earning_count),
            amount: Number(row.total_amount),
            pending: Number(row.pending_amount)
          };
        } else if (level === 2) {
          stats.level2 = {
            count: Number(row.earning_count),
            amount: Number(row.total_amount),
            pending: Number(row.pending_amount)
          };
        } else if (level === 3) {
          stats.level3 = {
            count: Number(row.earning_count),
            amount: Number(row.total_amount),
            pending: Number(row.pending_amount)
          };
        }
      });

      return stats;
    } catch (err) {
      this.logger.error('[referral-earnings] getReferralEarningsByLevel error:', err);
      return {
        level1: { count: 0, amount: 0, pending: 0 },
        level2: { count: 0, amount: 0, pending: 0 },
        level3: { count: 0, amount: 0, pending: 0 }
      };
    }
  }

  async markEarningAsPaid(earningId: number, referrerId: number): Promise<ReferralEarning> {
    const res = await this.pool.query(
      `UPDATE referral_earnings 
         SET status = $3, paid_at = NOW()
       WHERE id = $1 AND referrer_id = $2 AND status = 'PENDING'
       RETURNING *`,
      [earningId, referrerId, EarningStatus.PAID],
    );
    if (res.rows.length === 0) throw new Error('Начисление не найдено или уже выплачено');
    const row = res.rows[0];
    try {
      await this.pool.query(
        `INSERT INTO referral_earning_logs (earning_id, action, actor_user_id, meta)
         VALUES ($1, $2, $3, $4)`,
        [earningId, 'PAID', null, JSON.stringify({ referrerId })],
      );
    } catch (e) {
      this.logger.warn('[referral-earnings] failed to log earning paid:', (e as Error)?.message);
    }
    return row;
  }

  async getPendingEarnings(limit = 100): Promise<PendingEarning[]> {
    const res = await this.pool.query(
      `SELECT re.*, u.username, u.first_name
         FROM referral_earnings re
         JOIN users u ON re.referrer_id = u.telegram_id
        WHERE re.status = 'PENDING'
     ORDER BY re.created_at ASC
        LIMIT $1`,
      [limit],
    );
    return res.rows;
  }

  async getPendingForReferrer(referrerId: number): Promise<ReferralEarning[]> {
    const res = await this.pool.query(
      `SELECT * FROM referral_earnings WHERE referrer_id = $1 AND status = 'PENDING' ORDER BY created_at ASC`,
      [referrerId],
    );
    return res.rows;
  }

  async payAllPendingForReferrer(referrerId: number): Promise<{ paidCount: number; totalAmount: number }> {
    const pending = await this.getPendingForReferrer(referrerId);
    let paidCount = 0;
    let totalAmount = 0;
    for (const earning of pending) {
      try {
        const updated = await this.markEarningAsPaid(earning.id, referrerId);
        paidCount++;
        totalAmount += Number(updated.commission_amount);
      } catch {
        // Игнорируем ошибки при выплате
      }
    }
    return { paidCount, totalAmount };
  }
}


