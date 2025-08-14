import { Inject, Injectable } from '@nestjs/common';
import { PG_POOL } from '../database/database.module';

@Injectable()
export class UsersService {
  constructor(@Inject(PG_POOL) private readonly pool: any) {}

  async upsertFromContext(ctx: any): Promise<boolean> {
    const u = ctx.from;
    if (!u) return false;
    try {
      const res = await this.pool.query('SELECT telegram_id FROM users WHERE telegram_id = $1', [u.id]);
      const isNewUser = res.rowCount === 0;
      await this.pool.query(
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
        ],
      );
      return isNewUser;
    } catch (err) {
      console.error('[users][pg] Ошибка upsert:', err);
      return false;
    }
  }
}


