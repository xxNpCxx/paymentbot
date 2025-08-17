import { Inject, Injectable, Logger } from '@nestjs/common';
import { PG_POOL } from '../database/database.module';
import { Pool } from 'pg';

export interface ReferralLevel {
  id: number;
  referrer_id: number;
  referred_id: number;
  level: number;
  created_at: Date;
}

export interface ReferralCommissionSetting {
  id: number;
  level: number;
  commission_percent: number;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface ReferralStructure {
  referrer_id: number;
  referrer_username: string;
  referrer_first_name: string;
  referred_id: number;
  referred_username: string;
  referred_first_name: string;
  level: number;
  commission_percent: number;
  referral_date: Date;
}

export interface ReferralLevelStats {
  referrer_id: number;
  level: number;
  referral_count: number;
  commission_percent: number;
}

@Injectable()
export class MultiLevelReferralsService {
  private readonly logger = new Logger(MultiLevelReferralsService.name);

  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  /**
   * Создает многоуровневые реферальные связи
   */
  async createMultiLevelReferrals(referrerId: number, referredId: number): Promise<boolean> {
    if (referrerId === referredId) return false;
    
    try {
      // Используем функцию из БД для создания связей
      await this.pool.query(
        'SELECT create_multi_level_referrals($1, $2)',
        [referrerId, referredId]
      );
      
      this.logger.log(`[multi-level-referrals] Created multi-level referrals: ${referrerId} -> ${referredId}`);
      return true;
    } catch (err) {
      this.logger.error('[multi-level-referrals] createMultiLevelReferrals error:', err);
      return false;
    }
  }

  /**
   * Получает структуру рефералов для пользователя
   */
  async getReferralStructure(userId: number): Promise<ReferralStructure[]> {
    try {
      const result = await this.pool.query(
        'SELECT * FROM referral_structure_view WHERE referrer_id = $1 ORDER BY level, referral_date',
        [userId]
      );
      return result.rows;
    } catch (err) {
      this.logger.error('[multi-level-referrals] getReferralStructure error:', err);
      return [];
    }
  }

  /**
   * Получает статистику по уровням рефералов для пользователя
   */
  async getReferralLevelStats(userId: number): Promise<ReferralLevelStats[]> {
    try {
      const result = await this.pool.query(
        'SELECT * FROM referral_level_stats_view WHERE referrer_id = $1 ORDER BY level',
        [userId]
      );
      return result.rows;
    } catch (err) {
      this.logger.error('[multi-level-referrals] getReferralLevelStats error:', err);
      return [];
    }
  }

  /**
   * Получает количество рефералов по уровням для пользователя
   */
  async getReferralCountByLevel(userId: number): Promise<Map<number, number>> {
    try {
      const stats = await this.getReferralLevelStats(userId);
      const countMap = new Map<number, number>();
      
      stats.forEach(stat => {
        countMap.set(stat.level, stat.referral_count);
      });
      
      // Устанавливаем 0 для уровней без рефералов
      for (let i = 1; i <= 3; i++) {
        if (!countMap.has(i)) {
          countMap.set(i, 0);
        }
      }
      
      return countMap;
    } catch (err) {
      this.logger.error('[multi-level-referrals] getReferralCountByLevel error:', err);
      return new Map([[1, 0], [2, 0], [3, 0]]);
    }
  }

  /**
   * Получает настройки комиссий для всех уровней
   */
  async getCommissionSettings(): Promise<ReferralCommissionSetting[]> {
    try {
      const result = await this.pool.query(
        'SELECT * FROM referral_commission_settings ORDER BY level'
      );
      return result.rows;
    } catch (err) {
      this.logger.error('[multi-level-referrals] getCommissionSettings error:', err);
      return [];
    }
  }

  /**
   * Обновляет процент комиссии для определенного уровня
   */
  async updateCommissionSetting(level: number, commissionPercent: number): Promise<boolean> {
    try {
      if (level < 1 || level > 3) {
        throw new Error('Invalid level: must be 1, 2, or 3');
      }
      
      if (commissionPercent < 0 || commissionPercent > 1) {
        throw new Error('Invalid commission percent: must be between 0 and 1');
      }
      
      const result = await this.pool.query(
        'UPDATE referral_commission_settings SET commission_percent = $2, updated_at = NOW() WHERE level = $1 RETURNING *',
        [level, commissionPercent]
      );
      
      if (result.rows.length === 0) {
        throw new Error(`Commission setting for level ${level} not found`);
      }
      
      this.logger.log(`[multi-level-referrals] Updated commission for level ${level}: ${commissionPercent}`);
      return true;
    } catch (err) {
      this.logger.error('[multi-level-referrals] updateCommissionSetting error:', err);
      return false;
    }
  }

  /**
   * Активирует или деактивирует уровень комиссии
   */
  async toggleCommissionLevel(level: number, isActive: boolean): Promise<boolean> {
    try {
      if (level < 1 || level > 3) {
        throw new Error('Invalid level: must be 1, 2, or 3');
      }
      
      const result = await this.pool.query(
        'UPDATE referral_commission_settings SET is_active = $2, updated_at = NOW() WHERE level = $1 RETURNING *',
        [level, isActive]
      );
      
      if (result.rows.length === 0) {
        throw new Error(`Commission setting for level ${level} not found`);
      }
      
      this.logger.log(`[multi-level-referrals] Toggled level ${level} to ${isActive ? 'active' : 'inactive'}`);
      return true;
    } catch (err) {
      this.logger.error('[multi-level-referrals] toggleCommissionLevel error:', err);
      return false;
    }
  }

  /**
   * Получает полную информацию о реферальной структуре пользователя
   */
  async getUserReferralInfo(userId: number): Promise<{
    structure: ReferralStructure[];
    stats: ReferralLevelStats[];
    totalReferrals: number;
    totalEarnings: number;
  }> {
    try {
      const [structure, stats] = await Promise.all([
        this.getReferralStructure(userId),
        this.getReferralLevelStats(userId)
      ]);
      
      const totalReferrals = stats.reduce((sum, stat) => sum + stat.referral_count, 0);
      
      // Получаем общую сумму заработков (это будет реализовано в ReferralEarningsService)
      const totalEarnings = 0; // TODO: реализовать через ReferralEarningsService
      
      return {
        structure,
        stats,
        totalReferrals,
        totalEarnings
      };
    } catch (err) {
      this.logger.error('[multi-level-referrals] getUserReferralInfo error:', err);
      return {
        structure: [],
        stats: [],
        totalReferrals: 0,
        totalEarnings: 0
      };
    }
  }

  /**
   * Проверяет, является ли пользователь рефералом другого пользователя
   */
  async isUserReferral(userId: number, referrerId: number): Promise<boolean> {
    try {
      const result = await this.pool.query(
        'SELECT COUNT(*) FROM referral_levels WHERE referred_id = $1 AND referrer_id = $2',
        [userId, referrerId]
      );
      
      return Number(result.rows[0].count) > 0;
    } catch (err) {
      this.logger.error('[multi-level-referrals] isUserReferral error:', err);
      return false;
    }
  }

  /**
   * Получает всех рефералов пользователя по уровням
   */
  async getAllReferralsByLevel(userId: number): Promise<Map<number, number[]>> {
    try {
      const result = await this.pool.query(
        'SELECT level, referred_id FROM referral_levels WHERE referrer_id = $1 ORDER BY level, created_at',
        [userId]
      );
      
      const referralsMap = new Map<number, number[]>();
      
      // Инициализируем пустые массивы для всех уровней
      for (let i = 1; i <= 3; i++) {
        referralsMap.set(i, []);
      }
      
      // Заполняем массивы
      result.rows.forEach(row => {
        const level = row.level;
        const referredId = row.referred_id;
        
        if (referralsMap.has(level)) {
          referralsMap.get(level)!.push(referredId);
        }
      });
      
      return referralsMap;
    } catch (err) {
      this.logger.error('[multi-level-referrals] getAllReferralsByLevel error:', err);
      return new Map([[1, []], [2, []], [3, []]]);
    }
  }
}
