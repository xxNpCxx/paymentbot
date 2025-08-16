import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { Client } from 'pg';
import * as dotenv from 'dotenv';

// Загружаем переменные окружения
dotenv.config();

async function runMigrations() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    console.log('🔌 Подключение к базе данных...');
    await client.connect();
    console.log('✅ Подключение успешно');

    // Создаем таблицу для отслеживания миграций если её нет
    await client.query(`
      CREATE TABLE IF NOT EXISTS migrations (
        id SERIAL PRIMARY KEY,
        filename VARCHAR(255) NOT NULL UNIQUE,
        executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Читаем все SQL файлы миграций
    const migrationsDir = join(__dirname, '../../migrations');
    const migrationFiles = readdirSync(migrationsDir)
      .filter(file => file.endsWith('.sql'))
      .sort(); // Сортируем по имени файла

    console.log(`📁 Найдено ${migrationFiles.length} файлов миграций`);

    for (const filename of migrationFiles) {
      // Проверяем, была ли миграция уже выполнена
      const { rows } = await client.query(
        'SELECT id FROM migrations WHERE filename = $1',
        [filename]
      );

      if (rows.length > 0) {
        console.log(`⏭️  Миграция ${filename} уже выполнена, пропускаем`);
        continue;
      }

      console.log(`🚀 Выполняем миграцию: ${filename}`);
      
      // Читаем и выполняем SQL файл
      const sqlPath = join(migrationsDir, filename);
      const sql = readFileSync(sqlPath, 'utf8');
      
      await client.query(sql);
      
      // Записываем информацию о выполненной миграции
      await client.query(
        'INSERT INTO migrations (filename) VALUES ($1)',
        [filename]
      );
      
      console.log(`✅ Миграция ${filename} выполнена успешно`);
    }

    console.log('🎉 Все миграции выполнены успешно!');
  } catch (error) {
    console.error('❌ Ошибка при выполнении миграций:', error);
    throw error;
  } finally {
    await client.end();
  }
}

// Запускаем миграции если файл вызван напрямую
if (require.main === module) {
  runMigrations()
    .then(() => {
      console.log('🏁 Миграции завершены');
      process.exit(0);
    })
    .catch((error) => {
      console.error('💥 Критическая ошибка:', error);
      process.exit(1);
    });
}

export { runMigrations };
