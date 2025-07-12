import pkg from 'pg';
const { Pool } = pkg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

export async function addReferral(referrerId, referredId) {
  if (referrerId === referredId) return false;
  try {
    await pool.query(
      'INSERT INTO referrals (referrer_id, referred_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [referrerId, referredId]
    );
    return true;
  } catch (err) {
    console.error('[referrals][pg] Ошибка добавления:', err);
    return false;
  }
}

export async function getReferralCount(referrerId) {
  try {
    const res = await pool.query(
      'SELECT COUNT(*) FROM referrals WHERE referrer_id = $1',
      [referrerId]
    );
    return Number(res.rows[0].count);
  } catch (err) {
    console.error('[referrals][pg] Ошибка подсчёта:', err);
    return 0;
  }
}

export function getReferralLink(botUsername, userId) {
  return `https://t.me/${botUsername}?start=${userId}`;
} 