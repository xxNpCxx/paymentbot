import { pool } from '../config.js';

/**
 * Сервис для работы с системой ролевого доступа
 * Включает кеширование прав пользователей и проверку доступа
 */
class PermissionsService {
  constructor() {
    this.permissionsCache = new Map(); // Кеш в памяти
    this.cacheExpiry = new Map(); // Время истечения кеша
    this.cacheTTL = 60 * 60 * 1000; // 1 час в миллисекундах
    this.isInitialized = false;
  }

  /**
   * Инициализация сервиса - загрузка всех разрешений в кеш
   */
  async initialize() {
    if (this.isInitialized) return;

    try {
      console.log('[PERMISSIONS] Инициализация сервиса прав доступа...');
      
      // Загружаем все разрешения
      await this.loadAllPermissions();
      
      // Загружаем все роли
      await this.loadAllRoles();
      
      // Очищаем устаревший кеш в базе
      await this.cleanupExpiredCache();
      
      this.isInitialized = true;
      console.log('[PERMISSIONS] Сервис прав доступа инициализирован');
    } catch (error) {
      console.error('[PERMISSIONS] Ошибка инициализации:', error);
      throw error;
    }
  }

  /**
   * Загрузка всех разрешений из базы данных
   */
  async loadAllPermissions() {
    try {
      const query = `
        SELECT id, name, display_name, description, category, is_active
        FROM permissions
        WHERE is_active = true
        ORDER BY category, name
      `;
      
      const result = await pool.query(query);
      this.permissions = result.rows;
      
      console.log(`[PERMISSIONS] Загружено ${this.permissions.length} разрешений`);
    } catch (error) {
      console.error('[PERMISSIONS] Ошибка загрузки разрешений:', error);
      throw error;
    }
  }

  /**
   * Загрузка всех ролей из базы данных
   */
  async loadAllRoles() {
    try {
      const query = `
        SELECT id, name, description
        FROM roles
        ORDER BY name
      `;
      
      const result = await pool.query(query);
      this.roles = result.rows;
      
      console.log(`[PERMISSIONS] Загружено ${this.roles.length} ролей`);
    } catch (error) {
      console.error('[PERMISSIONS] Ошибка загрузки ролей:', error);
      throw error;
    }
  }

  /**
   * Получение прав пользователя с кешированием
   */
  async getUserPermissions(userId) {
    userId = String(userId);
    
    // Проверяем кеш в памяти
    if (this.permissionsCache.has(userId)) {
      const expiry = this.cacheExpiry.get(userId);
      if (expiry && Date.now() < expiry) {
        return this.permissionsCache.get(userId);
      }
      // Кеш истек, удаляем
      this.permissionsCache.delete(userId);
      this.cacheExpiry.delete(userId);
    }

    try {
      // Получаем права из базы данных
      const permissions = await this.getUserPermissionsFromDB(userId);
      
      // Кешируем в памяти
      this.permissionsCache.set(userId, permissions);
      this.cacheExpiry.set(userId, Date.now() + this.cacheTTL);
      
      // Обновляем кеш в базе
      await this.updatePermissionsCacheInDB(userId, permissions);
      
      console.log(`[PERMISSIONS] Права пользователя ${userId} закешированы`);
      return permissions;
    } catch (error) {
      console.error(`[PERMISSIONS] Ошибка получения прав пользователя ${userId}:`, error);
      // Возвращаем базовые права в случае ошибки
      return this.getDefaultPermissions();
    }
  }

  /**
   * Получение прав пользователя из базы данных
   */
  async getUserPermissionsFromDB(userId) {
    const query = `
      SELECT DISTINCT
        p.name as permission_name,
        p.display_name,
        p.category,
        r.name as role_name,
        r.description as role_description
      FROM users u
      LEFT JOIN user_roles ur ON u.telegram_id = ur.user_id
      LEFT JOIN roles r ON ur.role_id = r.id
      LEFT JOIN role_permissions rp ON r.id = rp.role_id
      LEFT JOIN permissions p ON rp.permission_id = p.id
      WHERE u.telegram_id = $1 
        AND (p.is_active = true OR p.is_active IS NULL)
        AND (ur.expires_at IS NULL OR ur.expires_at > NOW())
      ORDER BY p.category, p.name
    `;
    
    const result = await pool.query(query, [userId]);
    
    // Если у пользователя нет ролей, даем базовую роль 'user'
    if (result.rows.length === 0) {
      return await this.getDefaultUserPermissions();
    }
    
    // Группируем права по категориям
    const permissions = {
      roles: [],
      permissions: {
        command: [],
        button: [],
        menu: []
      },
      hasRole: (roleName) => result.rows.some(row => row.role_name === roleName),
      hasPermission: (permissionName) => result.rows.some(row => row.permission_name === permissionName),
      canAccess: (permissionName) => result.rows.some(row => row.permission_name === permissionName)
    };
    
    // Заполняем роли
    const uniqueRoles = [...new Set(result.rows.map(row => row.role_name))];
    permissions.roles = uniqueRoles.map(roleName => {
      const row = result.rows.find(r => r.role_name === roleName);
      return {
        name: roleName,
        description: row.role_description
      };
    });
    
    // Заполняем разрешения по категориям
    result.rows.forEach(row => {
      if (row.permission_name && row.category) {
        permissions.permissions[row.category].push({
          name: row.permission_name,
          display_name: row.display_name
        });
      }
    });
    
    return permissions;
  }

  /**
   * Получение базовых прав для пользователя без ролей
   */
  async getDefaultUserPermissions() {
    const query = `
      SELECT p.name, p.display_name, p.category
      FROM permissions p
      JOIN role_permissions rp ON p.id = rp.permission_id
      JOIN roles r ON rp.role_id = r.id
      WHERE r.name = 'user' AND p.is_active = true
      ORDER BY p.category, p.name
    `;
    
    const result = await pool.query(query);
    
    const permissions = {
      roles: [{ name: 'user', description: 'Обычный пользователь' }],
      permissions: {
        command: [],
        button: [],
        menu: []
      },
      hasRole: (roleName) => roleName === 'user',
      hasPermission: (permissionName) => result.rows.some(row => row.name === permissionName),
      canAccess: (permissionName) => result.rows.some(row => row.name === permissionName)
    };
    
    // Группируем по категориям
    result.rows.forEach(row => {
      permissions.permissions[row.category].push({
        name: row.name,
        display_name: row.display_name
      });
    });
    
    return permissions;
  }

  /**
   * Получение базовых прав (для случаев ошибок)
   */
  getDefaultPermissions() {
    return {
      roles: [],
      permissions: {
        command: [],
        button: [],
        menu: []
      },
      hasRole: () => false,
      hasPermission: () => false,
      canAccess: () => false
    };
  }

  /**
   * Обновление кеша прав в базе данных
   */
  async updatePermissionsCacheInDB(userId, permissions) {
    try {
      const query = `
        INSERT INTO permissions_cache (user_id, permissions_data, expires_at)
        VALUES ($1, $2, NOW() + INTERVAL '1 hour')
        ON CONFLICT (user_id) 
        DO UPDATE SET 
          permissions_data = EXCLUDED.permissions_data,
          cached_at = NOW(),
          expires_at = EXCLUDED.expires_at
      `;
      
      await pool.query(query, [userId, JSON.stringify(permissions)]);
    } catch (error) {
      console.error(`[PERMISSIONS] Ошибка обновления кеша в БД для пользователя ${userId}:`, error);
    }
  }

  /**
   * Очистка устаревшего кеша
   */
  async cleanupExpiredCache() {
    try {
      await pool.query('SELECT cleanup_expired_cache()');
      console.log('[PERMISSIONS] Устаревший кеш очищен');
    } catch (error) {
      console.error('[PERMISSIONS] Ошибка очистки кеша:', error);
    }
  }

  /**
   * Принудительное обновление прав пользователя
   */
  async refreshUserPermissions(userId) {
    userId = String(userId);
    
    // Удаляем из кеша в памяти
    this.permissionsCache.delete(userId);
    this.cacheExpiry.delete(userId);
    
    // Удаляем из кеша в базе
    try {
      await pool.query('DELETE FROM permissions_cache WHERE user_id = $1', [userId]);
    } catch (error) {
      console.error(`[PERMISSIONS] Ошибка удаления кеша из БД для пользователя ${userId}:`, error);
    }
    
    console.log(`[PERMISSIONS] Кеш прав пользователя ${userId} сброшен`);
  }

  /**
   * Обновление роли пользователя
   */
  async updateUserRole(userId, roleName, grantedBy = null, expiresAt = null) {
    try {
      // Получаем ID роли
      const roleQuery = 'SELECT id FROM roles WHERE name = $1';
      const roleResult = await pool.query(roleQuery, [roleName]);
      
      if (roleResult.rows.length === 0) {
        throw new Error(`Роль '${roleName}' не найдена`);
      }
      
      const roleId = roleResult.rows[0].id;
      
      // Обновляем или создаем роль пользователя
      const upsertQuery = `
        INSERT INTO user_roles (user_id, role_id, granted_by, expires_at)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (user_id, role_id) 
        DO UPDATE SET 
          granted_by = EXCLUDED.granted_by,
          expires_at = EXCLUDED.expires_at
      `;
      
      await pool.query(upsertQuery, [userId, roleId, grantedBy, expiresAt]);
      
      // Обновляем кеш прав пользователя
      await this.refreshUserPermissions(userId);
      
      console.log(`[PERMISSIONS] Роль '${roleName}' назначена пользователю ${userId}`);
      return true;
    } catch (error) {
      console.error(`[PERMISSIONS] Ошибка обновления роли пользователя ${userId}:`, error);
      throw error;
    }
  }

  /**
   * Удаление роли пользователя
   */
  async removeUserRole(userId, roleName) {
    try {
      const query = `
        DELETE FROM user_roles 
        WHERE user_id = $1 AND role_id = (SELECT id FROM roles WHERE name = $2)
      `;
      
      const result = await pool.query(query, [userId, roleName]);
      
      if (result.rowCount > 0) {
        // Обновляем кеш прав пользователя
        await this.refreshUserPermissions(userId);
        console.log(`[PERMISSIONS] Роль '${roleName}' удалена у пользователя ${userId}`);
        return true;
      }
      
      return false;
    } catch (error) {
      console.error(`[PERMISSIONS] Ошибка удаления роли пользователя ${userId}:`, error);
      throw error;
    }
  }

  /**
   * Получение списка всех пользователей с их ролями
   */
  async getAllUsersWithRoles() {
    try {
      const query = `
        SELECT 
          u.telegram_id,
          u.username,
          u.first_name,
          u.last_name,
          COALESCE(
            string_agg(r.name, ', ' ORDER BY r.name),
            'user'
          ) as roles,
          u.last_active
        FROM users u
        LEFT JOIN user_roles ur ON u.telegram_id = ur.user_id
        LEFT JOIN roles r ON ur.role_id = r.id
        WHERE (ur.expires_at IS NULL OR ur.expires_at > NOW())
        GROUP BY u.telegram_id, u.username, u.first_name, u.last_name, u.last_active
        ORDER BY u.last_active DESC
      `;
      
      const result = await pool.query(query);
      return result.rows;
    } catch (error) {
      console.error('[PERMISSIONS] Ошибка получения списка пользователей:', error);
      throw error;
    }
  }

  /**
   * Получение статистики по ролям
   */
  async getRolesStatistics() {
    try {
      const query = `
        SELECT 
          r.name as role_name,
          r.description,
          COUNT(ur.user_id) as users_count
        FROM roles r
        LEFT JOIN user_roles ur ON r.id = ur.role_id
        WHERE (ur.expires_at IS NULL OR ur.expires_at > NOW())
        GROUP BY r.id, r.name, r.description
        ORDER BY r.name
      `;
      
      const result = await pool.query(query);
      return result.rows;
    } catch (error) {
      console.error('[PERMISSIONS] Ошибка получения статистики ролей:', error);
      throw error;
    }
  }

  /**
   * Проверка доступа пользователя к разрешению
   */
  async canAccess(userId, permissionName) {
    try {
      const permissions = await this.getUserPermissions(userId);
      return permissions.canAccess(permissionName);
    } catch (error) {
      console.error(`[PERMISSIONS] Ошибка проверки доступа ${permissionName} для пользователя ${userId}:`, error);
      return false;
    }
  }

  /**
   * Проверка роли пользователя
   */
  async hasRole(userId, roleName) {
    try {
      const permissions = await this.getUserPermissions(userId);
      return permissions.hasRole(roleName);
    } catch (error) {
      console.error(`[PERMISSIONS] Ошибка проверки роли ${roleName} для пользователя ${userId}:`, error);
      return false;
    }
  }
}

// Создаем единственный экземпляр сервиса
const permissionsService = new PermissionsService();

export default permissionsService;
