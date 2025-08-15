import { canAccess, hasRole } from './auth-middleware.js';

/**
 * Декоратор для автоматической проверки прав доступа к командам
 * @param {string} permissionName - Название разрешения для проверки
 * @param {Function} handler - Оригинальный обработчик
 * @returns {Function} - Обернутый обработчик с проверкой прав
 */
export function requirePermission(permissionName) {
  return function(target, propertyKey, descriptor) {
    const originalMethod = descriptor.value;
    
    descriptor.value = async function(ctx, ...args) {
      if (!canAccess(ctx, permissionName)) {
        await ctx.reply(`❌ У вас нет доступа к ${permissionName}`);
        return;
      }
      
      return originalMethod.call(this, ctx, ...args);
    };
    
    return descriptor;
  };
}

/**
 * Декоратор для автоматической проверки роли
 * @param {string} roleName - Название роли для проверки
 * @param {Function} handler - Оригинальный обработчик
 * @returns {Function} - Обернутый обработчик с проверкой роли
 */
export function requireRole(roleName) {
  return function(target, propertyKey, descriptor) {
    const originalMethod = descriptor.value;
    
    descriptor.value = async function(ctx, ...args) {
      if (!hasRole(ctx, roleName)) {
        await ctx.reply(`❌ У вас нет роли ${roleName}`);
        return;
      }
      
      return originalMethod.call(this, ctx, ...args);
    };
    
    return descriptor;
  };
}

/**
 * Фабрика для создания обработчиков с автоматической проверкой прав
 * @param {string} permissionName - Название разрешения
 * @param {Function} handler - Оригинальный обработчик
 * @returns {Function} - Обработчик с проверкой прав
 */
export function createProtectedHandler(permissionName, handler) {
  return async (ctx, ...args) => {
    if (!canAccess(ctx, permissionName)) {
      await ctx.reply(`❌ У вас нет доступа к ${permissionName}`);
      return;
    }
    
    return handler(ctx, ...args);
  };
}

/**
 * Фабрика для создания обработчиков команд с автоматической проверкой прав
 * @param {string} permissionName - Название разрешения
 * @param {Function} handler - Оригинальный обработчик
 * @returns {Function} - Обработчик команды с проверкой прав
 */
export function createProtectedCommand(permissionName, handler) {
  return async (ctx, ...args) => {
    if (!canAccess(ctx, permissionName)) {
      await ctx.reply(`❌ У вас нет доступа к команде ${permissionName}`);
      return;
    }
    
    return handler(ctx, ...args);
  };
}

/**
 * Фабрика для создания обработчиков действий с автоматической проверкой прав
 * @param {string} permissionName - Название разрешения
 * @param {Function} handler - Оригинальный обработчик
 * @returns {Function} - Обработчик действия с проверкой прав
 */
export function createProtectedAction(permissionName, handler) {
  return async (ctx, ...args) => {
    if (!canAccess(ctx, permissionName)) {
      await ctx.answerCbQuery('Нет доступа');
      return;
    }
    
    return handler(ctx, ...args);
  };
}

/**
 * Фабрика для создания обработчиков текста с автоматической проверкой прав
 * @param {string} permissionName - Название разрешения
 * @param {Function} handler - Оригинальный обработчик
 * @returns {Function} - Обработчик текста с проверкой прав
 */
export function createProtectedTextHandler(permissionName, handler) {
  return async (ctx, ...args) => {
    if (!canAccess(ctx, permissionName)) {
      await ctx.reply(`❌ У вас нет доступа к ${permissionName}`);
      return;
    }
    
    return handler(ctx, ...args);
  };
}

/**
 * Универсальная функция для регистрации защищенных обработчиков
 * @param {Object} bot - Экземпляр бота
 * @param {Object} handlers - Объект с обработчиками и их разрешениями
 */
export function registerProtectedHandlers(bot, handlers) {
  Object.entries(handlers).forEach(([type, config]) => {
    const { permission, handler } = config;
    
    switch (type) {
      case 'command':
        bot.command(permission, createProtectedCommand(permission, handler));
        break;
      case 'action':
        bot.action(permission, createProtectedAction(permission, handler));
        break;
      case 'hears':
        bot.hears(permission, createProtectedTextHandler(permission, handler));
        break;
      case 'regex':
        bot.hears(new RegExp(permission), createProtectedTextHandler(permission, handler));
        break;
      default:
        console.warn(`[PERMISSIONS] Неизвестный тип обработчика: ${type}`);
    }
  });
}

/**
 * Middleware для автоматической проверки прав по названию разрешения
 * Использует название разрешения как ключ для проверки доступа
 */
export function autoPermissionMiddleware(permissionName) {
  return async (ctx, next) => {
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
