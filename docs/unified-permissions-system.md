# 🔐 Унифицированная система проверки прав доступа

## 📋 Обзор

Новая система автоматически регистрирует все обработчики с проверкой прав, устраняя дублирование кода и импортов. Все права проверяются централизованно через конфигурационные файлы.

## 🏗️ Архитектура

### Компоненты системы

1. **`permission-decorators.js`** - Декораторы и фабрики для создания защищенных обработчиков
2. **`handlers-config.js`** - Конфигурация всех обработчиков с их разрешениями
3. **`auto-handler-registry.js`** - Автоматический регистратор обработчиков
4. **`auth-middleware.js`** - Обновленный middleware для проверки прав

### Принцип работы

1. **Конфигурация**: Все обработчики описываются в `handlers-config.js`
2. **Автоматическая регистрация**: Система сама регистрирует все обработчики с проверкой прав
3. **Централизованная проверка**: Права проверяются автоматически без дублирования кода

## 🚀 Использование

### 1. Автоматическая регистрация

```javascript
import { registerAllProtectedHandlers } from './utils/auto-handler-registry.js';

// Регистрируем все обработчики автоматически
registerAllProtectedHandlers(bot);
```

### 2. Конфигурация обработчиков

```javascript
// handlers-config.js
const commandHandlers = {
  operator: {
    permission: 'operator',
    handler: async (ctx, pool) => {
      // Логика обработчика
      await ctx.scene.enter('operator', { pool });
    }
  }
};
```

### 3. Создание защищенных обработчиков вручную

```javascript
import { createProtectedCommand, createProtectedAction } from './utils/permission-decorators.js';

// Защищенная команда
bot.command('custom', createProtectedCommand('custom_permission', async (ctx) => {
  // Логика команды
}));

// Защищенное действие
bot.action('custom_action', createProtectedAction('custom_permission', async (ctx) => {
  // Логика действия
}));
```

## 📁 Структура файлов

### permission-decorators.js

```javascript
// Декораторы для автоматической проверки прав
export function requirePermission(permissionName) { ... }
export function requireRole(roleName) { ... }

// Фабрики для создания защищенных обработчиков
export function createProtectedCommand(permissionName, handler) { ... }
export function createProtectedAction(permissionName, handler) { ... }
export function createProtectedTextHandler(permissionName, handler) { ... }

// Универсальная регистрация
export function registerProtectedHandlers(bot, handlers) { ... }
```

### handlers-config.js

```javascript
// Конфигурация команд
const commandHandlers = {
  operator: {
    permission: 'operator',
    handler: async (ctx, pool) => { ... }
  }
};

// Конфигурация действий
const actionHandlers = {
  admin_settings: {
    permission: 'admin_settings',
    handler: async (ctx) => { ... }
  }
};

// Конфигурация текстовых обработчиков
const textHandlers = {
  '⚙️ Настройки': {
    permission: 'admin_settings',
    handler: async (ctx) => { ... }
  }
};

// Конфигурация regex обработчиков
const regexHandlers = {
  '^role_(\\d+)_(\\w+)$': {
    permission: 'manage_operators',
    handler: async (ctx) => { ... }
  }
};
```

### auto-handler-registry.js

```javascript
// Автоматическая регистрация всех типов обработчиков
export function registerAllProtectedHandlers(bot) { ... }
export function registerProtectedCommands(bot) { ... }
export function registerProtectedActions(bot) { ... }
export function registerProtectedTextHandlers(bot) { ... }
export function registerProtectedRegexHandlers(bot) { ... }

// Утилиты
export function quickProtect(permissionName, handler, type) { ... }
export function createAutoPermissionMiddleware(permissionName) { ... }
```

## 🔧 Примеры использования

### Старый способ (с дублированием)

```javascript
// ❌ Плохо - дублирование импортов и проверок
bot.command('operator', async (ctx) => {
  const { canAccess } = await import('./utils/auth-middleware.js');
  
  if (!canAccess(ctx, 'operator')) {
    await ctx.reply('❌ У вас нет доступа к панели оператора');
    return;
  }
  
  // Логика команды
  await ctx.scene.enter('operator', { pool });
});

bot.action('admin_settings', async (ctx) => {
  const { canAccess } = await import('./utils/auth-middleware.js');
  
  if (!canAccess(ctx, 'admin_settings')) {
    await ctx.answerCbQuery('Нет доступа');
    return;
  }
  
  // Логика действия
});
```

### Новый способ (унифицированный)

```javascript
// ✅ Хорошо - автоматическая регистрация с проверкой прав
// handlers-config.js
const commandHandlers = {
  operator: {
    permission: 'operator',
    handler: async (ctx, pool) => {
      // Логика команды
      await ctx.scene.enter('operator', { pool });
    }
  }
};

const actionHandlers = {
  admin_settings: {
    permission: 'admin_settings',
    handler: async (ctx) => {
      // Логика действия
    }
  }
};

// bot.js - автоматическая регистрация
registerAllProtectedHandlers(bot);
```

## 🎯 Преимущества новой системы

### 1. **Устранение дублирования**
- Нет повторных импортов `auth-middleware`
- Нет дублирования проверок прав
- Централизованная конфигурация

### 2. **Автоматизация**
- Автоматическая регистрация всех обработчиков
- Автоматическая проверка прав
- Автоматическое логирование

### 3. **Читаемость кода**
- Четкое разделение логики и прав доступа
- Конфигурация в отдельном файле
- Легко добавлять новые обработчики

### 4. **Безопасность**
- Централизованная проверка прав
- Невозможно забыть проверить права
- Автоматическое логирование всех проверок

## 📊 Статистика регистрации

При запуске система выводит подробную статистику:

```
[AUTO-REGISTRY] 🚀 Начало автоматической регистрации всех обработчиков...
[AUTO-REGISTRY] Регистрация защищенных команд...
[AUTO-REGISTRY] ✅ Команда /operator зарегистрирована с разрешением: operator
[AUTO-REGISTRY] ✅ Команда /adminmenu зарегистрирована с разрешением: adminmenu
[AUTO-REGISTRY] Зарегистрировано 5 команд

[AUTO-REGISTRY] Регистрация защищенных действий...
[AUTO-REGISTRY] ✅ Действие admin_settings зарегистрировано с разрешением: admin_settings
[AUTO-REGISTRY] ✅ Действие admin_commands зарегистрировано с разрешением: admin_commands
[AUTO-REGISTRY] Зарегистрировано 6 действий

[AUTO-REGISTRY] 🎉 Все защищенные обработчики зарегистрированы успешно!
[AUTO-REGISTRY] 📊 Статистика регистрации:
   • Команды: 5
   • Действия: 6
   • Текст: 3
   • Regex: 4
   • Всего: 18
```

## 🔄 Миграция с старой системы

### Шаг 1: Создание конфигурации

```javascript
// handlers-config.js
const commandHandlers = {
  // Перенести существующие команды
  existingCommand: {
    permission: 'existing_permission',
    handler: existingHandlerFunction
  }
};
```

### Шаг 2: Замена регистрации

```javascript
// Было
bot.command('existingCommand', existingHandler);

// Стало
// Автоматически регистрируется через registerAllProtectedHandlers(bot)
```

### Шаг 3: Удаление дублированного кода

```javascript
// Удалить все импорты auth-middleware
// Удалить все проверки canAccess
// Оставить только логику обработчиков
```

## 🚨 Обработка ошибок

### Автоматическое логирование

```javascript
// Все ошибки автоматически логируются
[AUTO-REGISTRY] ❌ Ошибка регистрации команды /custom: Error message
[AUTO-REGISTRY] ❌ Ошибка регистрации действия custom_action: Error message
```

### Graceful degradation

```javascript
// Если обработчик не может быть зарегистрирован, система продолжает работу
// и логирует ошибку для последующего исправления
```

## 🔧 Настройка и кастомизация

### Добавление новых типов обработчиков

```javascript
// permission-decorators.js
export function createProtectedCustomHandler(permissionName, handler) {
  return async (ctx, ...args) => {
    if (!canAccess(ctx, permissionName)) {
      await ctx.reply(`❌ У вас нет доступа к ${permissionName}`);
      return;
    }
    
    return handler(ctx, ...args);
  };
}

// auto-handler-registry.js
export function registerProtectedCustomHandlers(bot) {
  // Логика регистрации
}
```

### Кастомизация сообщений об ошибках

```javascript
// permission-decorators.js
export function createProtectedCommand(permissionName, handler, errorMessage = null) {
  return async (ctx, ...args) => {
    if (!canAccess(ctx, permissionName)) {
      const message = errorMessage || `❌ У вас нет доступа к команде ${permissionName}`;
      await ctx.reply(message);
      return;
    }
    
    return handler(ctx, ...args);
  };
}
```

## 📝 Лучшие практики

### 1. **Именование разрешений**
```javascript
// ✅ Хорошо - описательные названия
permission: 'manage_users'
permission: 'view_statistics'
permission: 'edit_settings'

// ❌ Плохо - неясные названия
permission: 'perm1'
permission: 'admin'
permission: 'access'
```

### 2. **Группировка обработчиков**
```javascript
// ✅ Хорошо - логическая группировка
const adminHandlers = {
  admin_settings: { permission: 'admin_settings', handler: ... },
  admin_commands: { permission: 'admin_commands', handler: ... }
};

const operatorHandlers = {
  operator_panel: { permission: 'operator_panel', handler: ... },
  manage_deals: { permission: 'manage_deals', handler: ... }
};
```

### 3. **Документирование разрешений**
```javascript
// ✅ Хорошо - с описанием
permission: 'admin_settings', // Доступ к настройкам администратора
permission: 'manage_operators', // Управление операторами
permission: 'view_statistics', // Просмотр статистики
```

## 🆘 Устранение неполадок

### Проблема: Обработчик не регистрируется

```bash
# 1. Проверить логи
[AUTO-REGISTRY] ❌ Ошибка регистрации команды /custom: Error message

# 2. Проверить конфигурацию
const commandHandlers = {
  custom: {  // ✅ Правильно
    permission: 'custom_permission',
    handler: async (ctx) => { ... }
  }
};

# 3. Проверить существование разрешения в БД
SELECT * FROM permissions WHERE name = 'custom_permission';
```

### Проблема: Права не проверяются

```bash
# 1. Проверить инициализацию сервиса прав
[PERMISSIONS] Сервис прав доступа инициализирован

# 2. Проверить регистрацию обработчиков
[AUTO-REGISTRY] 🎉 Все защищенные обработчики зарегистрированы успешно!

# 3. Проверить middleware
bot.use(authMiddleware);
```

### Проблема: Дублирование обработчиков

```bash
# 1. Убрать ручную регистрацию
// ❌ Убрать это
bot.command('custom', customHandler);

// ✅ Оставить только автоматическую
registerAllProtectedHandlers(bot);
```

## 📚 Дополнительные ресурсы

- [Документация по системе ролевого доступа](./permissions-system-readme.md)
- [Примеры конфигурации обработчиков](./handlers-config.js)
- [API декораторов и фабрик](./permission-decorators.js)

---

**🎉 Унифицированная система проверки прав готова к использованию!**

Теперь все обработчики регистрируются автоматически с проверкой прав, без дублирования кода и импортов.
