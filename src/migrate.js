import pkg from 'pg';
import fs from 'fs';
import path from 'path';
const { Pool } = pkg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

async function ensureMigrationsTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS migrations (
      id SERIAL PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      applied_at TIMESTAMP DEFAULT NOW()
    )
  `);
}

async function getAppliedMigrations() {
  const res = await pool.query('SELECT name FROM migrations');
  return new Set(res.rows.map(r => r.name));
}

async function applyMigration(name, sql) {
  await pool.query('BEGIN');
  try {
    await pool.query(sql);
    await pool.query('INSERT INTO migrations (name) VALUES ($1)', [name]);
    await pool.query('COMMIT');
    console.log(`✅ Миграция применена: ${name}`);
  } catch (err) {
    await pool.query('ROLLBACK');
    console.error(`❌ Ошибка миграции ${name}:`, err);
    throw err;
  }
}

async function runMigrations() {
  await ensureMigrationsTable();
  const applied = await getAppliedMigrations();
  const dir = path.resolve('migrations');
  const files = fs.readdirSync(dir)
    .filter(f => f.endsWith('.sql'))
    .sort();
  for (const file of files) {
    if (!applied.has(file)) {
      const sql = fs.readFileSync(path.join(dir, file), 'utf8');
      await applyMigration(file, sql);
    } else {
      console.log(`↪️  Уже применена: ${file}`);
    }
  }
  await pool.end();
}

runMigrations().catch(e => {
  console.error('Ошибка миграций:', e);
  process.exit(1);
}); 