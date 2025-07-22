import { pool } from '../config.js';

export async function getSetting(key) {
  const res = await pool.query('SELECT value FROM settings WHERE key = $1', [key]);
  return res.rows[0]?.value ?? null;
}

export async function setSetting(key, value) {
  await pool.query(
    'INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value',
    [key, value]
  );
}

export async function getCommissionPercent() {
  const value = await getSetting('commission_percent');
  const percent = parseFloat(value);
  if (isNaN(percent) || percent < 0 || percent > 1) return 0.2;
  return percent;
}

export async function setCommissionPercent(percent) {
  if (typeof percent !== 'number' || percent < 0 || percent > 1) throw new Error('Процент должен быть от 0 до 1');
  await setSetting('commission_percent', percent.toString());
}

export async function getReferralCommissionPercent() {
  const value = await getSetting('referral_commission_percent');
  const percent = parseFloat(value);
  if (isNaN(percent) || percent < 0 || percent > 1) return 0.25;
  return percent;
}

export async function setReferralCommissionPercent(percent) {
  if (typeof percent !== 'number' || percent < 0 || percent > 1) throw new Error('Процент должен быть от 0 до 1');
  await setSetting('referral_commission_percent', percent.toString());
}

export async function getOwnerId() {
  const value = await getSetting('owner_id');
  return value ? value.trim() : null;
}

export async function getAdminIds() {
  const value = await getSetting('admin_ids');
  return value ? value.split(',').map(id => id.trim()).filter(Boolean) : [];
}

export async function getOperatorIds() {
  const value = await getSetting('operator_ids');
  return value ? value.split(',').map(id => id.trim()).filter(Boolean) : [];
}

export async function checkRole(userId, role) {
  userId = String(userId);
  if (role === 'owner') {
    return userId === await getOwnerId();
  }
  if (role === 'admin') {
    const admins = await getAdminIds();
    return admins.includes(userId);
  }
  if (role === 'operator') {
    const ops = await getOperatorIds();
    return ops.includes(userId) || await checkRole(userId, 'admin');
  }
  return false;
} 