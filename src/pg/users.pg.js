import { pool } from '../config.js';

export async function upsertUser(ctx) {
  const u = ctx.from;
  if (!u) return false;
  try {
    // Проверяем, есть ли пользователь
    const res = await pool.query('SELECT telegram_id FROM users WHERE telegram_id = $1', [u.id]);
    const isNewUser = res.rowCount === 0;
    await pool.query(
      `INSERT INTO users (telegram_id, username, first_name, last_name, language_code, is_bot)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (telegram_id) DO UPDATE
         SET username = EXCLUDED.username,
             first_name = EXCLUDED.first_name,
             last_name = EXCLUDED.last_name,
             language_code = EXCLUDED.language_code,
             is_bot = EXCLUDED.is_bot,
             last_active = NOW(),
             requests_count = users.requests_count + 1`,
      [
        u.id,
        u.username || null,
        u.first_name || null,
        u.last_name || null,
        u.language_code || null,
        u.is_bot || false,
      ]
    );
    return isNewUser;
  } catch (err) {
    console.error('[users][pg] Ошибка upsert:', err);
    return false;
  }
}

// Получение пользователя по telegram_id
export async function getUserByTelegramId(telegramId) {
  try {
    const result = await pool.query(
      'SELECT * FROM users WHERE telegram_id = $1',
      [telegramId]
    );
    return result.rows[0] || null;
  } catch (err) {
    console.error('[users][pg] Ошибка получения пользователя:', err);
    return null;
  }
} 