import pkg from 'pg';
const { Pool } = pkg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

export async function upsertUser(ctx) {
  const u = ctx.from;
  if (!u) return;
  try {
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
  } catch (err) {
    console.error('[users][pg] Ошибка upsert:', err);
  }
} 