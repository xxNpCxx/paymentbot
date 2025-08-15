import permissionsService from './permissions.service.js';

/**
 * Middleware для проверки и кеширования прав пользователя в сессии
 * Использует новую систему ролевого доступа с кешированием в БД
 */
export async function authMiddleware(ctx, next) {
  // Проверяем, что у нас есть пользователь
  if (!ctx.from?.id) {
    return next();
  }

  const userId = String(ctx.from.id);

  // Если права уже проверены в этой сессии - используем их
  if (ctx.session?.userRights) {
    return next();
  }

  try {
    // Получаем права пользователя через новый сервис
    const permissions = await permissionsService.getUserPermissions(userId);
    
    // Сохраняем права в сессии для быстрого доступа
    ctx.session.userRights = {
      ...permissions,
      // Добавляем быстрые проверки для совместимости
      isOwner: permissions.hasRole('owner'),
      isAdmin: permissions.hasRole('admin'),
      isOperator: permissions.hasRole('operator'),
      isAnyAdmin: permissions.hasRole('owner') || permissions.hasRole('admin'),
      isAnyOperator: permissions.hasRole('owner') || permissions.hasRole('admin') || permissions.hasRole('operator')
    };

    console.log(`[AUTH] Права пользователя ${userId} закешированы:`, {
      roles: permissions.roles.map(r => r.name),
      permissionsCount: Object.values(permissions.permissions).flat().length
    });
  } catch (error) {
    console.error(`[AUTH] Ошибка проверки прав пользователя ${userId}:`, error);
    // В случае ошибки устанавливаем базовые права (без привилегий)
    ctx.session.userRights = {
      roles: [],
      permissions: { command: [], button: [], menu: [] },
      hasRole: () => false,
      hasPermission: () => false,
      canAccess: () => false,
      isOwner: false,
      isAdmin: false,
      isOperator: false,
      isAnyAdmin: false,
      isAnyOperator: false
    };
  }

  return next();
}

/**
 * Вспомогательные функции для проверки прав
 */
export function getUserRights(ctx) {
  return ctx.session?.userRights || {
    roles: [],
    permissions: { command: [], button: [], menu: [] },
    hasRole: () => false,
    hasPermission: () => false,
    canAccess: () => false,
    isOwner: false,
    isAdmin: false,
    isOperator: false,
    isAnyAdmin: false,
    isAnyOperator: false
  };
}

export function isOwner(ctx) {
  return getUserRights(ctx).isOwner;
}

export function isAdmin(ctx) {
  return getUserRights(ctx).isAdmin;
}

export function isOperator(ctx) {
  return getUserRights(ctx).isOperator;
}

export function isAnyAdmin(ctx) {
  return getUserRights(ctx).isAnyAdmin;
}

export function isAnyOperator(ctx) {
  return getUserRights(ctx).isAnyOperator;
}

/**
 * Проверка доступа к конкретному разрешению
 */
export function canAccess(ctx, permissionName) {
  return getUserRights(ctx).canAccess(permissionName);
}

/**
 * Проверка роли пользователя
 */
export function hasRole(ctx, roleName) {
  return getUserRights(ctx).hasRole(roleName);
}

/**
 * Middleware для принудительного обновления прав пользователя
 * Используется когда нужно обновить права (например, после изменения ролей)
 */
export async function refreshUserRights(ctx, next) {
  if (ctx.from?.id) {
    // Удаляем закешированные права
    delete ctx.session?.userRights;
    console.log(`[AUTH] Права пользователя ${ctx.from.id} сброшены для обновления`);
  }
  return next();
}

/**
 * Функция для обновления прав конкретного пользователя
 * Используется когда администратор изменяет роли пользователей
 */
export async function refreshSpecificUserRights(userId) {
  try {
    await permissionsService.refreshUserPermissions(userId);
    console.log(`[AUTH] Права пользователя ${userId} обновлены`);
    return true;
  } catch (error) {
    console.error(`[AUTH] Ошибка обновления прав пользователя ${userId}:`, error);
    return false;
  }
}

/**
 * Функция для проверки доступа к команде
 */
export async function checkCommandAccess(ctx, commandName) {
  return canAccess(ctx, commandName);
}

/**
 * Функция для проверки доступа к кнопке меню
 */
export async function checkButtonAccess(ctx, buttonName) {
  return canAccess(ctx, buttonName);
}

/**
 * Функция для проверки доступа к меню
 */
export async function checkMenuAccess(ctx, menuName) {
  return canAccess(ctx, menuName);
}
