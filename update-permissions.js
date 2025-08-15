#!/usr/bin/env node

/**
 * Скрипт для обновления разрешений в существующей базе данных
 * Добавляет недостающие разрешения и обновляет права ролей
 */

import { pool } from './src/config.js';

async function updatePermissions() {
  console.log('🔄 Обновление разрешений в базе данных...');
  
  try {
    // Добавляем недостающие разрешения
    const newPermissions = [
      ['operator', 'Панель оператора', 'Доступ к команде /operator', 'command'],
      ['adminmenu', 'Админ меню', 'Доступ к команде /adminmenu', 'command'],
      ['forcekeyboard', 'Принудительная клавиатура', 'Доступ к команде /forcekeyboard', 'command']
    ];
    
    console.log('📝 Добавление новых разрешений...');
    
    for (const [name, displayName, description, category] of newPermissions) {
      try {
        await pool.query(`
          INSERT INTO permissions (name, display_name, description, category, is_active)
          VALUES ($1, $2, $3, $4, true)
          ON CONFLICT (name) DO UPDATE SET
            display_name = EXCLUDED.display_name,
            description = EXCLUDED.description,
            category = EXCLUDED.category,
            is_active = true
        `, [name, displayName, description, category]);
        
        console.log(`   ✅ Разрешение ${name} добавлено/обновлено`);
      } catch (error) {
        console.error(`   ❌ Ошибка добавления разрешения ${name}:`, error.message);
      }
    }
    
    // Обновляем права ролей
    console.log('🔗 Обновление прав ролей...');
    
    // Admin получает все разрешения
    const adminPermissions = await pool.query(`
      SELECT p.id FROM permissions p 
      WHERE p.is_active = true AND p.name NOT IN ('owner_specific')
    `);
    
    const adminRole = await pool.query('SELECT id FROM roles WHERE name = $1', ['admin']);
    
    if (adminRole.rows.length > 0) {
      for (const perm of adminPermissions.rows) {
        try {
          await pool.query(`
            INSERT INTO role_permissions (role_id, permission_id)
            VALUES ($1, $2)
            ON CONFLICT (role_id, permission_id) DO NOTHING
          `, [adminRole.rows[0].id, perm.id]);
        } catch (error) {
          console.error(`   ❌ Ошибка назначения разрешения admin:`, error.message);
        }
      }
      console.log('   ✅ Права администратора обновлены');
    }
    
    // Operator получает базовые + операторские разрешения
    const operatorPermissions = await pool.query(`
      SELECT p.id FROM permissions p 
      WHERE p.is_active = true AND p.name IN (
        'start', 'help', 'myid', 'main_menu', 'buy_crypto', 'my_deals', 
        'referral_system', 'support', 'rules', 'sell_btc', 'news_channel', 
        'reviews', 'operator_panel', 'operator', 'buy_menu', 'deals_menu', 'operator_menu'
      )
    `);
    
    const operatorRole = await pool.query('SELECT id FROM roles WHERE name = $1', ['operator']);
    
    if (operatorRole.rows.length > 0) {
      for (const perm of operatorPermissions.rows) {
        try {
          await pool.query(`
            INSERT INTO role_permissions (role_id, permission_id)
            VALUES ($1, $2)
            ON CONFLICT (role_id, permission_id) DO NOTHING
          `, [operatorRole.rows[0].id, perm.id]);
        } catch (error) {
          console.error(`   ❌ Ошибка назначения разрешения operator:`, error.message);
        }
      }
      console.log('   ✅ Права оператора обновлены');
    }
    
    // User получает базовые разрешения
    const userPermissions = await pool.query(`
      SELECT p.id FROM permissions p 
      WHERE p.is_active = true AND p.name IN (
        'start', 'help', 'myid', 'main_menu', 'buy_crypto', 'my_deals', 
        'referral_system', 'support', 'rules', 'sell_btc', 'news_channel', 'reviews'
      )
    `);
    
    const userRole = await pool.query('SELECT id FROM roles WHERE name = $1', ['user']);
    
    if (userRole.rows.length > 0) {
      for (const perm of userPermissions.rows) {
        try {
          await pool.query(`
            INSERT INTO role_permissions (role_id, permission_id)
            VALUES ($1, $2)
            ON CONFLICT (role_id, permission_id) DO NOTHING
          `, [userRole.rows[0].id, perm.id]);
        } catch (error) {
          console.error(`   ❌ Ошибка назначения разрешения user:`, error.message);
        }
      }
      console.log('   ✅ Права пользователя обновлены');
    }
    
    // Очищаем кеш для всех пользователей
    console.log('🧹 Очистка кеша разрешений...');
    await pool.query('DELETE FROM permissions_cache');
    console.log('   ✅ Кеш разрешений очищен');
    
    console.log('\n🎉 Обновление разрешений завершено успешно!');
    console.log('\n📋 Что было добавлено:');
    console.log('   • Разрешение operator - для команды /operator');
    console.log('   • Разрешение adminmenu - для команды /adminmenu');
    console.log('   • Разрешение forcekeyboard - для команды /forcekeyboard');
    console.log('\n🔄 Права ролей обновлены');
    console.log('🧹 Кеш разрешений очищен');
    
  } catch (error) {
    console.error('❌ Ошибка обновления разрешений:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Запускаем обновление
updatePermissions().catch(console.error);
