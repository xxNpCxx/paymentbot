import { pool } from "../config.js";

// Константы статусов сделок
export const DEAL_STATUS = {
  NEW: "STATUS_NEW",
  OPEN: "STATUS_OPEN",
  USER_CONFIRM_PAYMENT: "STATUS_USER_CONFIRM_PAYMENT",
  SUCCESS: "STATUS_SUCCESS",
  OPERATOR_CANCEL_PAYMENT: "STATUS_OPERATOR_CANCEL_PAYMENT",
  USER_CANCEL_PAYMENT: "STATUS_USER_CANCEL_PAYMENT",
  PENDING_CHECK: "STATUS_PENDING_CHECK",
};

// Создание новой сделки
export async function createDeal(
  userId,
  currency,
  cryptoAmount,
  fiatAmount,
  walletAddress,
) {
  try {
    const result = await pool.query(
      `INSERT INTO deals (user_id, currency, crypto_amount, fiat_amount, wallet_address, status)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        userId,
        currency,
        cryptoAmount,
        fiatAmount,
        walletAddress,
        DEAL_STATUS.NEW,
      ],
    );
    return result.rows[0];
  } catch (err) {
    console.error("[deals] Ошибка создания сделки:", err);
    throw err;
  }
}

// Получение сделки по ID
export async function getDeal(dealId) {
  try {
    const result = await pool.query("SELECT * FROM deals WHERE id = $1", [
      dealId,
    ]);
    return result.rows[0] || null;
  } catch (err) {
    console.error("[deals] Ошибка получения сделки:", err);
    throw err;
  }
}

// Получение активной сделки пользователя
export async function getActiveDeal(userId) {
  try {
    const result = await pool.query(
      `SELECT * FROM deals 
       WHERE user_id = $1 
       AND status IN ($2, $3, $4, $5)
       ORDER BY created_at DESC 
       LIMIT 1`,
      [
        userId,
        DEAL_STATUS.NEW,
        DEAL_STATUS.OPEN,
        DEAL_STATUS.USER_CONFIRM_PAYMENT,
        DEAL_STATUS.PENDING_CHECK,
      ],
    );
    return result.rows[0] || null;
  } catch (err) {
    console.error("[deals] Ошибка получения активной сделки:", err);
    throw err;
  }
}

// Обновление статуса сделки
export async function updateDealStatus(dealId, status, additionalData = {}) {
  try {
    const updateFields = ["status = $2"];
    const values = [dealId, status];
    let paramIndex = 3;

    // Добавляем дополнительные поля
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

    const result = await pool.query(
      `UPDATE deals SET ${updateFields.join(", ")} WHERE id = $1 RETURNING *`,
      values,
    );
    return result.rows[0];
  } catch (err) {
    console.error("[deals] Ошибка обновления статуса сделки:", err);
    throw err;
  }
}

// Отмена сделки
export async function cancelDeal(dealId, cancelledBy, reason = null) {
  try {
    const status =
      cancelledBy === "user"
        ? DEAL_STATUS.USER_CANCEL_PAYMENT
        : DEAL_STATUS.OPERATOR_CANCEL_PAYMENT;
    const result = await pool.query(
      `UPDATE deals 
       SET status = $2, cancelled_at = NOW(), cancelled_by = $3, cancelled_reason = $4
       WHERE id = $1 
       RETURNING *`,
      [dealId, status, cancelledBy, reason],
    );

    // Отменяем реферальное начисление при отмене сделки
    if (result.rows[0]) {
      try {
        const { getEarningByDealId, cancelEarning } = await import(
          "./referral-earnings.pg.js"
        );
        const earning = await getEarningByDealId(dealId);

        if (earning && earning.status === "PENDING") {
          await cancelEarning(earning.id, earning.referrer_id);
          console.log(
            `[deals] Реферальное начисление ${earning.id} отменено при отмене сделки ${dealId}`,
          );
        }
      } catch (earningError) {
        console.error(
          "[deals] Ошибка отмены реферального начисления:",
          earningError,
        );
        // Не прерываем отмену сделки из-за ошибки начисления
      }
    }

    return result.rows[0];
  } catch (err) {
    console.error("[deals] Ошибка отмены сделки:", err);
    throw err;
  }
}

// Завершение сделки успешно
export async function completeDeal(dealId, transactionUrl = null) {
  try {
    const result = await pool.query(
      `UPDATE deals 
       SET status = $2, transaction_url = $3
       WHERE id = $1 
       RETURNING *`,
      [dealId, DEAL_STATUS.SUCCESS, transactionUrl],
    );

    // Создаём реферальное начисление при успешном завершении сделки
    if (result.rows[0]) {
      try {
        const { createReferralEarning } = await import(
          "./referral-earnings.pg.js"
        );
        await createReferralEarning(
          dealId,
          result.rows[0].fiat_amount,
          result.rows[0].currency,
        );
      } catch (earningError) {
        console.error(
          "[deals] Ошибка создания реферального начисления:",
          earningError,
        );
        // Не прерываем завершение сделки из-за ошибки начисления
      }
    }

    return result.rows[0];
  } catch (err) {
    console.error("[deals] Ошибка завершения сделки:", err);
    throw err;
  }
}

// Получение всех сделок для оператора с пагинацией и фильтрами
export async function getAllDeals(limit = 5, offset = 0, statusFilter = null) {
  try {
    let query = "SELECT * FROM deals";
    const values = [];
    let paramIndex = 1;

    // Фильтры по статусу
    if (statusFilter === "active") {
      query += ` WHERE status IN ('STATUS_NEW', 'STATUS_OPEN', 'STATUS_USER_CONFIRM_PAYMENT', 'STATUS_PENDING_CHECK')`;
    } else if (statusFilter === "completed") {
      query += ` WHERE status = 'STATUS_SUCCESS'`;
    } else if (statusFilter === "cancelled") {
      query += ` WHERE status IN ('STATUS_OPERATOR_CANCEL_PAYMENT', 'STATUS_USER_CANCEL_PAYMENT')`;
    } else if (statusFilter && statusFilter !== "all") {
      query += ` WHERE status = $${paramIndex++}`;
      values.push(statusFilter);
    }

    query += ` ORDER BY created_at DESC LIMIT $${paramIndex++} OFFSET $${paramIndex}`;
    values.push(limit, offset);

    const result = await pool.query(query, values);
    return result.rows;
  } catch (err) {
    console.error("[deals] Ошибка получения всех сделок:", err);
    throw err;
  }
}

// Получение общего количества сделок для пагинации
export async function getDealsCount(statusFilter = null) {
  try {
    let query = "SELECT COUNT(*) as count FROM deals";
    const values = [];

    if (statusFilter === "active") {
      query += ` WHERE status IN ('STATUS_NEW', 'STATUS_OPEN', 'STATUS_USER_CONFIRM_PAYMENT', 'STATUS_PENDING_CHECK')`;
    } else if (statusFilter === "completed") {
      query += ` WHERE status = 'STATUS_SUCCESS'`;
    } else if (statusFilter === "cancelled") {
      query += ` WHERE status IN ('STATUS_OPERATOR_CANCEL_PAYMENT', 'STATUS_USER_CANCEL_PAYMENT')`;
    } else if (statusFilter && statusFilter !== "all") {
      query += ` WHERE status = $1`;
      values.push(statusFilter);
    }

    const result = await pool.query(query, values);
    return parseInt(result.rows[0].count);
  } catch (err) {
    console.error("[deals] Ошибка получения количества сделок:", err);
    throw err;
  }
}

// Получение сделок оператора
export async function getOperatorDeals(operatorId, status = null) {
  try {
    let query = "SELECT * FROM deals WHERE operator_id = $1";
    const values = [operatorId];

    if (status) {
      query += " AND status = $2";
      values.push(status);
    }

    query += " ORDER BY created_at DESC";

    const result = await pool.query(query, values);
    return result.rows;
  } catch (err) {
    console.error("[deals] Ошибка получения сделок оператора:", err);
    throw err;
  }
}

// Получение сделок пользователя
export async function getUserDeals(userId, limit = 10) {
  try {
    const result = await pool.query(
      "SELECT * FROM deals WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2",
      [userId, limit],
    );
    return result.rows;
  } catch (err) {
    console.error("[deals] Ошибка получения сделок пользователя:", err);
    throw err;
  }
}

// Получение просроченных сделок для автоотмены
export async function getExpiredDeals() {
  try {
    const result = await pool.query(
      `SELECT * FROM deals 
       WHERE status IN ($1, $2) 
       AND expires_at < NOW()`,
      [DEAL_STATUS.USER_CONFIRM_PAYMENT, DEAL_STATUS.PENDING_CHECK],
    );
    return result.rows;
  } catch (err) {
    console.error("[deals] Ошибка получения просроченных сделок:", err);
    throw err;
  }
}

// Статистика сделок
export async function getDealsStats() {
  try {
    const result = await pool.query(`
      SELECT 
        COUNT(*) as total_deals,
        COUNT(CASE WHEN status = 'STATUS_SUCCESS' THEN 1 END) as completed_deals,
        COUNT(CASE WHEN status IN ('STATUS_OPERATOR_CANCEL_PAYMENT', 'STATUS_USER_CANCEL_PAYMENT') THEN 1 END) as cancelled_deals,
        COUNT(CASE WHEN status IN ('STATUS_NEW', 'STATUS_OPEN', 'STATUS_USER_CONFIRM_PAYMENT', 'STATUS_PENDING_CHECK') THEN 1 END) as active_deals,
        SUM(CASE WHEN status = 'STATUS_SUCCESS' THEN fiat_amount ELSE 0 END) as total_volume
      FROM deals
    `);
    return result.rows[0];
  } catch (err) {
    console.error("[deals] Ошибка получения статистики сделок:", err);
    throw err;
  }
}

// Установка времени истечения сделки (15 минут)
export async function setDealExpiration(dealId, minutes = 15) {
  try {
    const expiresAt = new Date(Date.now() + minutes * 60 * 1000);
    const result = await pool.query(
      "UPDATE deals SET expires_at = $2 WHERE id = $1 RETURNING *",
      [dealId, expiresAt],
    );
    return result.rows[0];
  } catch (err) {
    console.error("[deals] Ошибка установки времени истечения:", err);
    throw err;
  }
}
