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

  async createOnDealSuccess(dealId: number, dealAmount: number, currency: string): Promise<ReferralEarning | null> {
    const dealResult = await this.pool.query('SELECT user_id FROM deals WHERE id = $1', [dealId]);
    if (dealResult.rows.length === 0) throw new Error('Сделка не найдена');
    const userId = dealResult.rows[0].user_id;

    const refResult = await this.pool.query('SELECT referrer_id FROM referrals WHERE referred_id = $1', [userId]);
    if (refResult.rows.length === 0) return null;
    const referrerId = refResult.rows[0].referrer_id;

    const commissionRate = await this.settings.getReferralCommissionPercent();
    const commissionAmount = Math.round(dealAmount * commissionRate * 100) / 100;

    const result = await this.pool.query(
      `INSERT INTO referral_earnings (referrer_id, deal_id, deal_amount, commission_rate, commission_amount, currency, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (referrer_id, deal_id) DO NOTHING
       RETURNING *`,
      [referrerId, dealId, dealAmount, commissionRate, commissionAmount, currency, EarningStatus.PENDING],
    );
    return result.rows[0];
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


