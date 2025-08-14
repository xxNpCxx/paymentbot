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
    return res.rows[0];
  }
}


