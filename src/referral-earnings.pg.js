import { pool } from './config.js';
import analytics from './analytics.js';

// Константы статусов
export const EARNING_STATUS = {
  PENDING: 'PENDING',
  PAID: 'PAID',
  CANCELLED: 'CANCELLED'
};

// Стандартная комиссия 25%
export const DEFAULT_COMMISSION_RATE = 0.25;

/**
 * Создание реферального начисления при успешной сделке
 */
export async function createReferralEarning(dealId, dealAmount, currency) {
  try {
    // Получаем информацию о сделке
    const dealResult = await pool.query(
      'SELECT user_id FROM deals WHERE id = $1',
      [dealId]
    );
    
    if (dealResult.rows.length === 0) {
      throw new Error('Сделка не найдена');
    }
    
    const userId = dealResult.rows[0].user_id;
    
    // Находим реферера пользователя
    const referralResult = await pool.query(
      'SELECT referrer_id FROM referrals WHERE referred_id = $1',
      [userId]
    );
    
    if (referralResult.rows.length === 0) {
      console.log(`[referral-earnings] Пользователь ${userId} не имеет реферера`);
      return null; // Нет реферера
    }
    
    const referrerId = referralResult.rows[0].referrer_id;
    
    // Рассчитываем комиссию (25% от суммы сделки)
    const commissionAmount = Math.round(dealAmount * DEFAULT_COMMISSION_RATE * 100) / 100;
    
    // Создаём запись о начислении
    const result = await pool.query(
      `INSERT INTO referral_earnings 
       (referrer_id, deal_id, deal_amount, commission_rate, commission_amount, currency, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (referrer_id, deal_id) DO NOTHING
       RETURNING *`,
      [referrerId, dealId, dealAmount, DEFAULT_COMMISSION_RATE, commissionAmount, currency, EARNING_STATUS.PENDING]
    );
    
    if (result.rows.length > 0) {
      console.log(`[referral-earnings] Создано начисление: ${commissionAmount} RUB для реферера ${referrerId} за сделку ${dealId}`);
      
      // Отслеживаем создание начисления
      try {
        const { getUserByTelegramId } = await import('./users.pg.js');
        const user = await getUserByTelegramId(referrerId);
        analytics.trackReferralEarningCreated(referrerId, user?.username, dealId, dealAmount, commissionAmount, currency);
      } catch (analyticsError) {
        console.error('[referral-earnings] Ошибка аналитики:', analyticsError);
      }
      
      return result.rows[0];
    } else {
      console.log(`[referral-earnings] Начисление уже существует для сделки ${dealId} и реферера ${referrerId}`);
      return null;
    }
    
  } catch (err) {
    console.error('[referral-earnings] Ошибка создания начисления:', err);
    throw err;
  }
}

/**
 * Получение всех начислений реферера
 */
export async function getReferralEarnings(referrerId, status = null, limit = 50) {
  try {
    let query = 'SELECT * FROM referral_earnings WHERE referrer_id = $1';
    const values = [referrerId];
    let paramIndex = 2;
    
    if (status) {
      query += ` AND status = $${paramIndex++}`;
      values.push(status);
    }
    
    query += ' ORDER BY created_at DESC LIMIT $' + paramIndex;
    values.push(limit);
    
    const result = await pool.query(query, values);
    return result.rows;
  } catch (err) {
    console.error('[referral-earnings] Ошибка получения начислений:', err);
    throw err;
  }
}

/**
 * Получение статистики начислений реферера
 */
export async function getReferralEarningsStats(referrerId) {
  try {
    const result = await pool.query(
      `SELECT 
        COUNT(*) as total_earnings,
        COUNT(CASE WHEN status = 'PENDING' THEN 1 END) as pending_earnings,
        COUNT(CASE WHEN status = 'PAID' THEN 1 END) as paid_earnings,
        SUM(CASE WHEN status = 'PENDING' THEN commission_amount ELSE 0 END) as pending_amount,
        SUM(CASE WHEN status = 'PAID' THEN commission_amount ELSE 0 END) as paid_amount,
        SUM(commission_amount) as total_amount
       FROM referral_earnings 
       WHERE referrer_id = $1`,
      [referrerId]
    );
    
    return result.rows[0];
  } catch (err) {
    console.error('[referral-earnings] Ошибка получения статистики:', err);
    throw err;
  }
}

/**
 * Отметка начисления как выплаченного
 */
export async function markEarningAsPaid(earningId, referrerId) {
  try {
    const result = await pool.query(
      `UPDATE referral_earnings 
       SET status = $3, paid_at = NOW()
       WHERE id = $1 AND referrer_id = $2 AND status = 'PENDING'
       RETURNING *`,
      [earningId, referrerId, EARNING_STATUS.PAID]
    );
    
    if (result.rows.length === 0) {
      throw new Error('Начисление не найдено или уже выплачено');
    }
    
    console.log(`[referral-earnings] Начисление ${earningId} отмечено как выплаченное`);
    
    // Отслеживаем выплату начисления
    try {
      const { getUserByTelegramId } = await import('./users.pg.js');
      const user = await getUserByTelegramId(referrerId);
      analytics.trackReferralEarningPaid(referrerId, user?.username, earningId, result.rows[0].commission_amount, result.rows[0].deal_id);
    } catch (analyticsError) {
      console.error('[referral-earnings] Ошибка аналитики выплаты:', analyticsError);
    }
    
    return result.rows[0];
  } catch (err) {
    console.error('[referral-earnings] Ошибка отметки выплаты:', err);
    throw err;
  }
}

/**
 * Отмена начисления (при отмене сделки)
 */
export async function cancelEarning(earningId, referrerId) {
  try {
    const result = await pool.query(
      `UPDATE referral_earnings 
       SET status = $3
       WHERE id = $1 AND referrer_id = $2 AND status = 'PENDING'
       RETURNING *`,
      [earningId, referrerId, EARNING_STATUS.CANCELLED]
    );
    
    if (result.rows.length === 0) {
      throw new Error('Начисление не найдено или уже обработано');
    }
    
    console.log(`[referral-earnings] Начисление ${earningId} отменено`);
    
    // Отслеживаем отмену начисления
    try {
      const { getUserByTelegramId } = await import('./users.pg.js');
      const user = await getUserByTelegramId(referrerId);
      analytics.trackReferralEarningCancelled(referrerId, user?.username, earningId, result.rows[0].deal_id, 'deal_cancelled');
    } catch (analyticsError) {
      console.error('[referral-earnings] Ошибка аналитики отмены:', analyticsError);
    }
    
    return result.rows[0];
  } catch (err) {
    console.error('[referral-earnings] Ошибка отмены начисления:', err);
    throw err;
  }
}

/**
 * Получение начисления по ID сделки
 */
export async function getEarningByDealId(dealId) {
  try {
    const result = await pool.query(
      'SELECT * FROM referral_earnings WHERE deal_id = $1',
      [dealId]
    );
    return result.rows[0] || null;
  } catch (err) {
    console.error('[referral-earnings] Ошибка получения начисления по сделке:', err);
    throw err;
  }
}

/**
 * Получение всех невыплаченных начислений (для администратора)
 */
export async function getPendingEarnings(limit = 100) {
  try {
    const result = await pool.query(
      `SELECT re.*, u.username, u.first_name
       FROM referral_earnings re
       JOIN users u ON re.referrer_id = u.telegram_id
       WHERE re.status = 'PENDING'
       ORDER BY re.created_at ASC
       LIMIT $1`,
      [limit]
    );
    return result.rows;
  } catch (err) {
    console.error('[referral-earnings] Ошибка получения невыплаченных начислений:', err);
    throw err;
  }
} 