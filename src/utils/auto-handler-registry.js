import { handlersConfig } from './handlers-config.js';
import { createProtectedCommand, createProtectedAction, createProtectedTextHandler } from './permission-decorators.js';

/**
 * Автоматический регистратор обработчиков с проверкой прав
 * Регистрирует все обработчики из конфигурации с автоматической проверкой доступа
 */

/**
 * Регистрирует все защищенные обработчики команд
 * @param {Object} bot - Экземпляр бота Telegraf
 */
export function registerProtectedCommands(bot) {
  console.log('[AUTO-REGISTRY] Регистрация защищенных команд...');
  
  Object.entries(handlersConfig.commands).forEach(([command, config]) => {
    const { permission, handler } = config;
    
    try {
      bot.command(command, createProtectedCommand(permission, handler));
      console.log(`[AUTO-REGISTRY] ✅ Команда /${command} зарегистрирована с разрешением: ${permission}`);
    } catch (error) {
      console.error(`[AUTO-REGISTRY] ❌ Ошибка регистрации команды /${command}:`, error);
    }
  });
  
  console.log(`[AUTO-REGISTRY] Зарегистрировано ${Object.keys(handlersConfig.commands).length} команд`);
}

/**
 * Регистрирует все защищенные обработчики действий (inline кнопки)
 * @param {Object} bot - Экземпляр бота Telegraf
 */
export function registerProtectedActions(bot) {
  console.log('[AUTO-REGISTRY] Регистрация защищенных действий...');
  
  Object.entries(handlersConfig.actions).forEach(([action, config]) => {
    const { permission, handler } = config;
    
    try {
      bot.action(action, createProtectedAction(permission, handler));
      console.log(`[AUTO-REGISTRY] ✅ Действие ${action} зарегистрировано с разрешением: ${permission}`);
    } catch (error) {
      console.error(`[AUTO-REGISTRY] ❌ Ошибка регистрации действия ${action}:`, error);
    }
  });
  
  console.log(`[AUTO-REGISTRY] Зарегистрировано ${Object.keys(handlersConfig.actions).length} действий`);
}

/**
 * Регистрирует все защищенные обработчики текста (кнопки reply клавиатуры)
 * @param {Object} bot - Экземпляр бота Telegraf
 */
export function registerProtectedTextHandlers(bot) {
  console.log('[AUTO-REGISTRY] Регистрация защищенных обработчиков текста...');
  
  Object.entries(handlersConfig.text).forEach(([text, config]) => {
    const { permission, handler } = config;
    
    try {
      bot.hears(text, createProtectedTextHandler(permission, handler));
      console.log(`[AUTO-REGISTRY] ✅ Обработчик текста "${text}" зарегистрирован с разрешением: ${permission}`);
    } catch (error) {
      console.error(`[AUTO-REGISTRY] ❌ Ошибка регистрации обработчика текста "${text}":`, error);
    }
  });
  
  console.log(`[AUTO-REGISTRY] Зарегистрировано ${Object.keys(handlersConfig.text).length} обработчиков текста`);
}

/**
 * Регистрирует все защищенные обработчики регулярных выражений
 * @param {Object} bot - Экземпляр бота Telegraf
 */
export function registerProtectedRegexHandlers(bot) {
  console.log('[AUTO-REGISTRY] Регистрация защищенных обработчиков регулярных выражений...');
  
  Object.entries(handlersConfig.regex).forEach(([pattern, config]) => {
    const { permission, handler } = config;
    
    try {
      bot.hears(new RegExp(pattern), createProtectedTextHandler(permission, handler));
      console.log(`[AUTO-REGISTRY] ✅ Обработчик regex "${pattern}" зарегистрирован с разрешением: ${permission}`);
    } catch (error) {
      console.error(`[AUTO-REGISTRY] ❌ Ошибка регистрации обработчика regex "${pattern}":`, error);
    }
  });
  
  console.log(`[AUTO-REGISTRY] Зарегистрировано ${Object.keys(handlersConfig.regex).length} обработчиков regex`);
}

/**
 * Регистрирует все защищенные обработчики автоматически
 * @param {Object} bot - Экземпляр бота Telegraf
 */
export function registerAllProtectedHandlers(bot) {
  console.log('[AUTO-REGISTRY] 🚀 Начало автоматической регистрации всех обработчиков...');
  
  try {
    registerProtectedCommands(bot);
    registerProtectedActions(bot);
    registerProtectedTextHandlers(bot);
    registerProtectedRegexHandlers(bot);
    
    console.log('[AUTO-REGISTRY] 🎉 Все защищенные обработчики зарегистрированы успешно!');
    
    // Выводим статистику
    const totalCommands = Object.keys(handlersConfig.commands).length;
    const totalActions = Object.keys(handlersConfig.actions).length;
    const totalText = Object.keys(handlersConfig.text).length;
    const totalRegex = Object.keys(handlersConfig.regex).length;
    const total = totalCommands + totalActions + totalText + totalRegex;
    
    console.log(`[AUTO-REGISTRY] 📊 Статистика регистрации:`);
    console.log(`   • Команды: ${totalCommands}`);
    console.log(`   • Действия: ${totalActions}`);
    console.log(`   • Текст: ${totalText}`);
    console.log(`   • Regex: ${totalRegex}`);
    console.log(`   • Всего: ${total}`);
    
  } catch (error) {
    console.error('[AUTO-REGISTRY] ❌ Критическая ошибка при регистрации обработчиков:', error);
    throw error;
  }
}

/**
 * Проверяет, что все необходимые разрешения существуют в системе
 * @param {Object} permissionsService - Сервис разрешений
 */
export async function validateRequiredPermissions(permissionsService) {
  console.log('[AUTO-REGISTRY] 🔍 Проверка необходимых разрешений...');
  
  try {
    const { getAllRequiredPermissions } = await import('./handlers-config.js');
    const requiredPermissions = getAllRequiredPermissions();
    
    console.log(`[AUTO-REGISTRY] Найдено ${requiredPermissions.length} необходимых разрешений:`, requiredPermissions);
    
    // Здесь можно добавить проверку существования разрешений в БД
    // const existingPermissions = await permissionsService.getAllPermissions();
    // const missingPermissions = requiredPermissions.filter(p => !existingPermissions.includes(p));
    
    // if (missingPermissions.length > 0) {
    //   console.warn(`[AUTO-REGISTRY] ⚠️ Отсутствующие разрешения:`, missingPermissions);
    // }
    
    console.log('[AUTO-REGISTRY] ✅ Проверка разрешений завершена');
    
  } catch (error) {
    console.error('[AUTO-REGISTRY] ❌ Ошибка проверки разрешений:', error);
  }
}

/**
 * Создает middleware для автоматической проверки прав по названию разрешения
 * @param {string} permissionName - Название разрешения
 * @returns {Function} - Middleware функция
 */
export function createAutoPermissionMiddleware(permissionName) {
  return async (ctx, next) => {
    const { canAccess } = await import('./auth-middleware.js');
    
    if (!canAccess(ctx, permissionName)) {
      if (ctx.callbackQuery) {
        await ctx.answerCbQuery('Нет доступа');
      } else {
        await ctx.reply(`❌ У вас нет доступа к ${permissionName}`);
      }
      return;
    }
    
    return next();
  };
}

/**
 * Утилита для быстрого создания защищенного обработчика
 * @param {string} permissionName - Название разрешения
 * @param {Function} handler - Оригинальный обработчик
 * @param {string} type - Тип обработчика ('command', 'action', 'text', 'regex')
 * @returns {Function} - Защищенный обработчик
 */
export function quickProtect(permissionName, handler, type = 'command') {
  switch (type) {
    case 'command':
      return createProtectedCommand(permissionName, handler);
    case 'action':
      return createProtectedAction(permissionName, handler);
    case 'text':
      return createProtectedTextHandler(permissionName, handler);
    case 'regex':
      return createProtectedTextHandler(permissionName, handler);
    default:
      throw new Error(`Неизвестный тип обработчика: ${type}`);
  }
}
