#!/usr/bin/env node

/**
 * Простой скрипт для тестирования подключения к базе данных
 */

import { pool } from './src/config.js';

async function testConnection() {
  console.log('🔌 Тестирование подключения к базе данных...');
  
  try {
    // Пробуем подключиться
    const client = await pool.connect();
    console.log('✅ Подключение к базе данных успешно!');
    
    // Проверяем версию PostgreSQL
    const result = await client.query('SELECT version()');
    console.log('📊 Версия PostgreSQL:', result.rows[0].version);
    
    // Проверяем существующие таблицы
    const tables = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
      ORDER BY table_name
    `);
    
    console.log('📋 Существующие таблицы:');
    tables.rows.forEach(row => {
      console.log(`   • ${row.table_name}`);
    });
    
    client.release();
    
  } catch (error) {
    console.error('❌ Ошибка подключения к базе данных:', error.message);
    
    if (error.code === '3D000') {
      console.log('💡 База данных не существует. Проверьте DATABASE_URL в .env файле.');
    } else if (error.code === 'ECONNREFUSED') {
      console.log('💡 Сервер базы данных недоступен. Проверьте, запущен ли PostgreSQL.');
    } else if (error.message.includes('SSL')) {
      console.log('💡 Проблема с SSL. Проверьте настройки SSL в config.js.');
    }
  } finally {
    await pool.end();
  }
}

// Запускаем тест
testConnection().catch(console.error);
