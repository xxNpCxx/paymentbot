import { Inject, Injectable } from '@nestjs/common';
import { PG_POOL } from '../database/database.module';
import { SettingsService } from '../settings/settings.service';

export enum EarningStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  CANCELLED = 'CANCELLED',
}

@Injectable()
export class ReferralEarningsService {
  constructor(
    @Inject(PG_POOL) private readonly pool: any,
    private readonly settings: SettingsService,
  ) {}

  async createOnDealSuccess(dealId: number, dealAmount: number, currency: string) {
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

  async getEarningByDealId(dealId: number) {
    const res = await this.pool.query('SELECT * FROM referral_earnings WHERE deal_id = $1', [dealId]);
    return res.rows[0] || null;
  }

  async cancelEarning(earningId: number, referrerId: number) {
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
      console.warn('[referral-earnings] failed to log earning cancel:', (e as any)?.message);
    }
    return row;
  }

  async getReferralEarnings(referrerId: number, status?: EarningStatus, limit = 50) {
    let query = 'SELECT * FROM referral_earnings WHERE referrer_id = $1';
    const values: any[] = [referrerId];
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

  async getReferralEarningsStats(referrerId: number) {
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

  async markEarningAsPaid(earningId: number, referrerId: number) {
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
      console.warn('[referral-earnings] failed to log earning paid:', (e as any)?.message);
    }
    return row;
  }

  async getPendingEarnings(limit = 100) {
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

  async getPendingForReferrer(referrerId: number) {
    const res = await this.pool.query(
      `SELECT * FROM referral_earnings WHERE referrer_id = $1 AND status = 'PENDING' ORDER BY created_at ASC`,
      [referrerId],
    );
    return res.rows;
  }

  async payAllPendingForReferrer(referrerId: number) {
    const pending = await this.getPendingForReferrer(referrerId);
    let paidCount = 0;
    let totalAmount = 0;
    for (const earning of pending) {
      try {
        const updated = await this.markEarningAsPaid(earning.id, referrerId);
        paidCount++;
        totalAmount += Number(updated.commission_amount);
      } catch {}
    }
    return { paidCount, totalAmount };
  }
}


