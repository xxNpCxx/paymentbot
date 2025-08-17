import { Inject, Injectable, Logger } from '@nestjs/common';
import { PG_POOL } from '../database/database.module';
import { Pool } from 'pg';

export enum WithdrawalRequestStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  PAID = 'PAID',
}

export interface WithdrawalRequest {
  id: number;
  user_id: number;
  amount: number;
  currency: string;
  withdrawal_details: string;
  user_instructions: string;
  status: WithdrawalRequestStatus;
  moderator_id?: number;
  moderator_notes?: string;
  processed_at?: Date;
  created_at: Date;
  updated_at: Date;
}

export interface WithdrawalRequestLog {
  id: number;
  request_id: number;
  action: string;
  actor_user_id?: number;
  meta?: any;
  created_at: Date;
}

export interface UserDealInfo {
  id: number;
  created_at: Date;
  fiat_amount: number;
  status: string;
}

@Injectable()
export class WithdrawalRequestsService {
  private readonly logger = new Logger(WithdrawalRequestsService.name);
  private readonly MIN_WITHDRAWAL_AMOUNT = 10000; // Минимальная сумма вывода 10,000

  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  /**
   * Создает заявку на вывод реферальных средств
   */
  async createWithdrawalRequest(
    userId: number,
    amount: number,
    currency: string,
    withdrawalDetails: string,
    userInstructions: string
  ): Promise<WithdrawalRequest | null> {
    try {
      // Проверяем минимальную сумму
      if (amount < this.MIN_WITHDRAWAL_AMOUNT) {
        throw new Error(`Минимальная сумма вывода: ${this.MIN_WITHDRAWAL_AMOUNT} ${currency}`);
      }

      // Проверяем, есть ли у пользователя достаточно средств для вывода
      const availableBalance = await this.getUserAvailableBalance(userId);
      if (availableBalance < amount) {
        throw new Error(`Недостаточно средств для вывода. Доступно: ${availableBalance} ${currency}`);
      }

      // Создаем заявку
      const result = await this.pool.query(
        `INSERT INTO referral_withdrawal_requests (
          user_id, amount, currency, withdrawal_details, user_instructions, status
        ) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [userId, amount, currency, withdrawalDetails, userInstructions, WithdrawalRequestStatus.PENDING]
      );

      const request = result.rows[0];

      // Логируем создание заявки
      await this.logWithdrawalAction(request.id, 'CREATED', userId, {
        amount,
        currency,
        withdrawalDetails,
        userInstructions
      });

      this.logger.log(`[withdrawal-requests] Created withdrawal request: ${request.id} for user ${userId}, amount: ${amount} ${currency}`);
      
      return request;
    } catch (err) {
      this.logger.error('[withdrawal-requests] createWithdrawalRequest error:', err);
      throw err;
    }
  }

  /**
   * Получает заявки пользователя
   */
  async getUserWithdrawalRequests(userId: number, status?: WithdrawalRequestStatus): Promise<WithdrawalRequest[]> {
    try {
      let query = 'SELECT * FROM referral_withdrawal_requests WHERE user_id = $1';
      const values: (number | WithdrawalRequestStatus)[] = [userId];
      let idx = 2;

      if (status) {
        query += ` AND status = $${idx++}`;
        values.push(status);
      }

      query += ' ORDER BY created_at DESC';

      const result = await this.pool.query(query, values);
      return result.rows;
    } catch (err) {
      this.logger.error('[withdrawal-requests] getUserWithdrawalRequests error:', err);
      return [];
    }
  }

  /**
   * Получает все заявки для модерации
   */
  async getAllWithdrawalRequests(
    status?: WithdrawalRequestStatus,
    limit = 50,
    offset = 0
  ): Promise<WithdrawalRequest[]> {
    try {
      let query = 'SELECT * FROM referral_withdrawal_requests';
      const values: (WithdrawalRequestStatus | number)[] = [];
      let idx = 1;

      if (status) {
        query += ` WHERE status = $${idx++}`;
        values.push(status);
      }

      query += ' ORDER BY created_at ASC LIMIT $' + idx + ' OFFSET $' + (idx + 1);
      values.push(limit, offset);

      const result = await this.pool.query(query, values);
      return result.rows;
    } catch (err) {
      this.logger.error('[withdrawal-requests] getAllWithdrawalRequests error:', err);
      return [];
    }
  }

  /**
   * Получает заявку по ID
   */
  async getWithdrawalRequestById(requestId: number): Promise<WithdrawalRequest | null> {
    try {
      const result = await this.pool.query(
        'SELECT * FROM referral_withdrawal_requests WHERE id = $1',
        [requestId]
      );
      return result.rows[0] || null;
    } catch (err) {
      this.logger.error('[withdrawal-requests] getWithdrawalRequestById error:', err);
      return null;
    }
  }

  /**
   * Одобряет заявку на вывод
   */
  async approveWithdrawalRequest(requestId: number, moderatorId: number, notes?: string): Promise<WithdrawalRequest> {
    try {
      const result = await this.pool.query(
        `UPDATE referral_withdrawal_requests 
         SET status = $2, moderator_id = $3, moderator_notes = $4, processed_at = NOW(), updated_at = NOW()
         WHERE id = $1 AND status = 'PENDING' RETURNING *`,
        [requestId, WithdrawalRequestStatus.APPROVED, moderatorId, notes]
      );

      if (result.rows.length === 0) {
        throw new Error('Заявка не найдена или уже обработана');
      }

      const request = result.rows[0];

      // Логируем одобрение
      await this.logWithdrawalAction(requestId, 'APPROVED', moderatorId, {
        notes,
        processedAt: request.processed_at
      });

      this.logger.log(`[withdrawal-requests] Approved withdrawal request: ${requestId} by moderator ${moderatorId}`);
      
      return request;
    } catch (err) {
      this.logger.error('[withdrawal-requests] approveWithdrawalRequest error:', err);
      throw err;
    }
  }

  /**
   * Отклоняет заявку на вывод
   */
  async rejectWithdrawalRequest(requestId: number, moderatorId: number, notes: string): Promise<WithdrawalRequest> {
    try {
      const result = await this.pool.query(
        `UPDATE referral_withdrawal_requests 
         SET status = $2, moderator_id = $3, moderator_notes = $4, processed_at = NOW(), updated_at = NOW()
         WHERE id = $1 AND status = 'PENDING' RETURNING *`,
        [requestId, WithdrawalRequestStatus.REJECTED, moderatorId, notes]
      );

      if (result.rows.length === 0) {
        throw new Error('Заявка не найдена или уже обработана');
      }

      const request = result.rows[0];

      // Логируем отклонение
      await this.logWithdrawalAction(requestId, 'REJECTED', moderatorId, {
        notes,
        processedAt: request.processed_at
      });

      this.logger.log(`[withdrawal-requests] Rejected withdrawal request: ${requestId} by moderator ${moderatorId}`);
      
      return request;
    } catch (err) {
      this.logger.error('[withdrawal-requests] rejectWithdrawalRequest error:', err);
      throw err;
    }
  }

  /**
   * Отмечает заявку как оплаченную
   */
  async markAsPaid(requestId: number, moderatorId: number, notes?: string): Promise<WithdrawalRequest> {
    try {
      const result = await this.pool.query(
        `UPDATE referral_withdrawal_requests 
         SET status = $2, moderator_id = $3, moderator_notes = $4, processed_at = NOW(), updated_at = NOW()
         WHERE id = $1 AND status = 'APPROVED' RETURNING *`,
        [requestId, WithdrawalRequestStatus.PAID, moderatorId, notes]
      );

      if (result.rows.length === 0) {
        throw new Error('Заявка не найдена или не одобрена');
      }

      const request = result.rows[0];

      // Логируем оплату
      await this.logWithdrawalAction(requestId, 'PAID', moderatorId, {
        notes,
        processedAt: request.processed_at
      });

      this.logger.log(`[withdrawal-requests] Marked withdrawal request as paid: ${requestId} by moderator ${moderatorId}`);
      
      return request;
    } catch (err) {
      this.logger.error('[withdrawal-requests] markAsPaid error:', err);
      throw err;
    }
  }

  /**
   * Получает последние 10 сделок пользователя
   */
  async getUserRecentDeals(userId: number, limit = 10): Promise<UserDealInfo[]> {
    try {
      const result = await this.pool.query(
        `SELECT id, created_at, fiat_amount, status 
         FROM deals 
         WHERE user_id = $1 
         ORDER BY created_at DESC 
         LIMIT $2`,
        [userId, limit]
      );
      return result.rows;
    } catch (err) {
      this.logger.error('[withdrawal-requests] getUserRecentDeals error:', err);
      return [];
    }
  }

  /**
   * Получает доступный баланс пользователя для вывода
   */
  async getUserAvailableBalance(userId: number): Promise<number> {
    try {
      const result = await this.pool.query(
        `SELECT COALESCE(SUM(commission_amount), 0) as available_balance
         FROM referral_earnings 
         WHERE referrer_id = $1 AND status = 'PENDING'`,
        [userId]
      );
      
      return Number(result.rows[0].available_balance);
    } catch (err) {
      this.logger.error('[withdrawal-requests] getUserAvailableBalance error:', err);
      return 0;
    }
  }

  /**
   * Получает статистику по заявкам на вывод
   */
  async getWithdrawalRequestsStats(): Promise<{
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    paid: number;
    totalAmount: number;
  }> {
    try {
      const result = await this.pool.query(
        `SELECT 
           COUNT(*) as total,
           COUNT(CASE WHEN status = 'PENDING' THEN 1 END) as pending,
           COUNT(CASE WHEN status = 'APPROVED' THEN 1 END) as approved,
           COUNT(CASE WHEN status = 'REJECTED' THEN 1 END) as rejected,
           COUNT(CASE WHEN status = 'PAID' THEN 1 END) as paid,
           COALESCE(SUM(CASE WHEN status IN ('PENDING', 'APPROVED') THEN amount ELSE 0 END), 0) as total_amount
         FROM referral_withdrawal_requests`
      );

      const stats = result.rows[0];
      return {
        total: Number(stats.total),
        pending: Number(stats.pending),
        approved: Number(stats.approved),
        rejected: Number(stats.rejected),
        paid: Number(stats.paid),
        totalAmount: Number(stats.total_amount)
      };
    } catch (err) {
      this.logger.error('[withdrawal-requests] getWithdrawalRequestsStats error:', err);
      return {
        total: 0,
        pending: 0,
        approved: 0,
        rejected: 0,
        paid: 0,
        totalAmount: 0
      };
    }
  }

  /**
   * Логирует действия с заявками на вывод
   */
  private async logWithdrawalAction(
    requestId: number,
    action: string,
    actorUserId?: number,
    meta?: any
  ): Promise<void> {
    try {
      await this.pool.query(
        `INSERT INTO withdrawal_request_logs (request_id, action, actor_user_id, meta)
         VALUES ($1, $2, $3, $4)`,
        [requestId, action, actorUserId, meta ? JSON.stringify(meta) : null]
      );
    } catch (err) {
      this.logger.warn('[withdrawal-requests] Failed to log withdrawal action:', (err as Error)?.message);
    }
  }

  /**
   * Получает логи заявки на вывод
   */
  async getWithdrawalRequestLogs(requestId: number): Promise<WithdrawalRequestLog[]> {
    try {
      const result = await this.pool.query(
        'SELECT * FROM withdrawal_request_logs WHERE request_id = $1 ORDER BY created_at ASC',
        [requestId]
      );
      return result.rows;
    } catch (err) {
      this.logger.error('[withdrawal-requests] getWithdrawalRequestLogs error:', err);
      return [];
    }
  }
}
