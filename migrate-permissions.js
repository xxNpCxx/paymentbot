#!/usr/bin/env node

/**
 * Скрипт для миграции системы ролевого доступа
 * Запускает миграцию 012_create_permissions_system.sql
 */

import { pool } from './src/config.js';
import fs from 'fs';
import path from 'path';

async function runMigration() {
  console.log('🚀 Запуск миграции системы ролевого доступа...');
  
  try {
    // Читаем файл миграции
    const migrationPath = path.join(process.cwd(), 'migrations', '012_create_permissions_system.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
    
    console.log('📖 Файл миграции прочитан');
    
    // Выполняем миграцию
    console.log('⚡ Выполнение SQL миграции...');
    await pool.query(migrationSQL);
    
    console.log('✅ Миграция успешно выполнена!');
    
    // Проверяем созданные таблицы
    console.log('🔍 Проверка созданных таблиц...');
    
    const tables = ['roles', 'permissions', 'role_permissions', 'user_roles', 'permissions_cache'];
    
    for (const table of tables) {
      try {
        const result = await pool.query(`SELECT COUNT(*) FROM ${table}`);
        console.log(`   📊 Таблица ${table}: ${result.rows[0].count} записей`);
      } catch (error) {
        console.error(`   ❌ Ошибка проверки таблицы ${table}:`, error.message);
      }
    }
    
    // Проверяем представление
    try {
      const result = await pool.query('SELECT COUNT(*) FROM user_permissions_view');
      console.log(`   📊 Представление user_permissions_view: ${result.rows[0].count} записей`);
    } catch (error) {
      console.error('   ❌ Ошибка проверки представления:', error.message);
    }
    
    console.log('\n🎉 Миграция завершена успешно!');
    console.log('\n📋 Что было создано:');
    console.log('   • Таблица roles - роли пользователей');
    console.log('   • Таблица permissions - разрешения (команды, кнопки, меню)');
    console.log('   • Таблица role_permissions - связь ролей и разрешений');
    console.log('   • Таблица user_roles - связь пользователей и ролей');
    console.log('   • Таблица permissions_cache - кеш прав доступа');
    console.log('   • Представление user_permissions_view - для просмотра прав');
    console.log('\n🔧 Команды для управления:');
    console.log('   /users - список всех пользователей с ролями');
    console.log('   /roles - статистика по ролям');
    console.log('   /role_123456789_admin - назначить роль admin пользователю 123456789');
    console.log('   /unrole_123456789_admin - удалить роль admin у пользователя 123456789');
    console.log('   /refresh_123456789 - обновить права пользователя 123456789');
    
  } catch (error) {
    console.error('❌ Ошибка выполнения миграции:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Запускаем миграцию
runMigration().catch(console.error);
