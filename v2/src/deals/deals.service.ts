import { Inject, Injectable, Logger } from '@nestjs/common';
import { PG_POOL } from '../database/database.module';
import { ReferralEarningsService } from '../referral-earnings/referral-earnings.service';
import { Pool } from 'pg';

export enum DealStatus {
  NEW = 'STATUS_NEW',
  OPEN = 'STATUS_OPEN',
  USER_CONFIRM_PAYMENT = 'STATUS_USER_CONFIRM_PAYMENT',
  SUCCESS = 'STATUS_SUCCESS',
  OPERATOR_CANCEL_PAYMENT = 'STATUS_OPERATOR_CANCEL_PAYMENT',
  USER_CANCEL_PAYMENT = 'STATUS_USER_CANCEL_PAYMENT',
  PENDING_CHECK = 'STATUS_PENDING_CHECK',
}

interface Deal {
  id: number;
  user_id: number;
  operator_id?: number;
  currency: string;
  crypto_amount: number;
  fiat_amount: number;
  wallet_address: string;
  status: DealStatus;
  created_at: Date;
  expires_at?: Date;
  transaction_url?: string;
}

interface DealStats {
  total_deals: string;
  completed_deals: string;
  cancelled_deals: string;
  active_deals: string;
  total_volume: string;
}

@Injectable()
export class DealsService {
  private readonly logger = new Logger(DealsService.name);

  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    private readonly referralEarnings: ReferralEarningsService,
  ) {}

  async createDeal(userId: number, currency: string, cryptoAmount: number, fiatAmount: number, walletAddress: string): Promise<Deal> {
    const result = await this.pool.query(
      `INSERT INTO deals (user_id, currency, crypto_amount, fiat_amount, wallet_address, status)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [userId, currency, cryptoAmount, fiatAmount, walletAddress, DealStatus.NEW],
    );
    return result.rows[0];
  }

  async getDeal(dealId: number): Promise<Deal | null> {
    const result = await this.pool.query('SELECT * FROM deals WHERE id = $1', [dealId]);
    return result.rows[0] || null;
  }

  async getActiveDeal(userId: number): Promise<Deal | null> {
    const result = await this.pool.query(
      `SELECT * FROM deals 
       WHERE user_id = $1 
       AND status IN ($2, $3, $4, $5)
       ORDER BY created_at DESC 
       LIMIT 1`,
      [userId, DealStatus.NEW, DealStatus.OPEN, DealStatus.USER_CONFIRM_PAYMENT, DealStatus.PENDING_CHECK],
    );
    return result.rows[0] || null;
  }

  async updateDealStatus(
    dealId: number,
    status: DealStatus,
    additionalData: Partial<{ operator_id: number; payment_instructions: string; payment_url: string; transaction_url: string; expires_at: Date }> = {},
  ): Promise<Deal> {
    const updateFields = ['status = $2'];
    const values: (string | number | Date)[] = [dealId, status];
    let paramIndex = 3;

    if (additionalData.operator_id !== undefined) {
      updateFields.push(`operator_id = $${paramIndex++}`);
      values.push(additionalData.operator_id);
    }
    if (additionalData.payment_instructions !== undefined) {
      updateFields.push(`payment_instructions = $${paramIndex++}`);
      values.push(additionalData.payment_instructions);
    }
    if (additionalData.payment_url !== undefined) {
      updateFields.push(`payment_url = $${paramIndex++}`);
      values.push(additionalData.payment_url);
    }
    if (additionalData.transaction_url !== undefined) {
      updateFields.push(`transaction_url = $${paramIndex++}`);
      values.push(additionalData.transaction_url);
    }
    if (additionalData.expires_at !== undefined) {
      updateFields.push(`expires_at = $${paramIndex++}`);
      values.push(additionalData.expires_at);
    }

    const result = await this.pool.query(`UPDATE deals SET ${updateFields.join(', ')} WHERE id = $1 RETURNING *`, values);
    return result.rows[0];
  }

  async cancelDeal(dealId: number, cancelledBy: 'user' | 'operator' | 'system', reason: string | null = null): Promise<Deal> {
    const status = cancelledBy === 'user' ? DealStatus.USER_CANCEL_PAYMENT : DealStatus.OPERATOR_CANCEL_PAYMENT;
    const result = await this.pool.query(
      `UPDATE deals 
       SET status = $2, cancelled_at = NOW(), cancelled_by = $3, cancelled_reason = $4
       WHERE id = $1 
       RETURNING *`,
      [dealId, status, cancelledBy, reason],
    );

    // Отменяем реферальное начисление при отмене сделки
    const updated = result.rows[0];
    if (updated) {
      try {
        const earning = await this.referralEarnings.getEarningByDealId(dealId);
        if (earning && earning.status === 'PENDING') {
          await this.referralEarnings.cancelEarning(earning.id, earning.referrer_id);
        }
      } catch (e) {
        // лог, но не прерываем отмену
        this.logger.error('[deals] cancelDeal: referral cancel error', e);
      }
    }
    return updated;
  }

  async completeDeal(dealId: number, transactionUrl: string | null = null): Promise<Deal> {
    const result = await this.pool.query(
      `UPDATE deals 
       SET status = $2, transaction_url = $3
       WHERE id = $1 
       RETURNING *`,
      [dealId, DealStatus.SUCCESS, transactionUrl],
    );

    const updated = result.rows[0];
    if (updated) {
      try {
        await this.referralEarnings.createOnDealSuccess(dealId, updated.fiat_amount, updated.currency);
      } catch (e) {
        this.logger.error('[deals] completeDeal: referral create error', e);
      }
    }
    return updated;
  }

  async getOperatorDeals(operatorId: number, status?: DealStatus): Promise<Deal[]> {
    let query = 'SELECT * FROM deals WHERE operator_id = $1';
    const values: (number | DealStatus)[] = [operatorId];
    if (status) {
      query += ' AND status = $2';
      values.push(status);
    }
    query += ' ORDER BY created_at DESC';
    const res = await this.pool.query(query, values);
    return res.rows;
  }

  async getUserDeals(userId: number, limit = 10): Promise<Deal[]> {
    const res = await this.pool.query('SELECT * FROM deals WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2', [userId, limit]);
    return res.rows;
  }

  async getExpiredDeals(): Promise<Deal[]> {
    const res = await this.pool.query(
      `SELECT * FROM deals 
       WHERE status IN ($1, $2) 
       AND expires_at < NOW()`,
      [DealStatus.USER_CONFIRM_PAYMENT, DealStatus.PENDING_CHECK],
    );
    return res.rows;
  }

  async getDealsStats(): Promise<DealStats> {
    const res = await this.pool.query(`
      SELECT 
        COUNT(*) as total_deals,
        COUNT(CASE WHEN status = 'STATUS_SUCCESS' THEN 1 END) as completed_deals,
        COUNT(CASE WHEN status IN ('STATUS_OPERATOR_CANCEL_PAYMENT', 'STATUS_USER_CANCEL_PAYMENT') THEN 1 END) as cancelled_deals,
        COUNT(CASE WHEN status IN ('STATUS_NEW', 'STATUS_OPEN', 'STATUS_USER_CONFIRM_PAYMENT', 'STATUS_PENDING_CHECK') THEN 1 END) as active_deals,
        SUM(CASE WHEN status = 'STATUS_SUCCESS' THEN fiat_amount ELSE 0 END) as total_volume
      FROM deals`);
    return res.rows[0];
  }

  async setDealExpiration(dealId: number, minutes = 15): Promise<Deal> {
    const expiresAt = new Date(Date.now() + minutes * 60 * 1000);
    const res = await this.pool.query('UPDATE deals SET expires_at = $2 WHERE id = $1 RETURNING *', [dealId, expiresAt]);
    return res.rows[0];
  }
}


