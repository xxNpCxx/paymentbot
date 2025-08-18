# 🚀 Production сборка Telegram бота для Render.com

## ✅ Что реализовано

### 1. Система логирования с переменной DEBUG
- **DEBUG=false** - только основные логи (ERROR, WARN, LOG)
- **DEBUG=true** - добавляет DEBUG логи и детализацию Telegram updates
- **DEBUG=verbose** - максимальная детализация с полными JSON объектами

### 2. Оптимизированная production сборка
- Отключены source maps для уменьшения размера
- Удалены комментарии из кода
- Исключены тестовые файлы
- Оптимизирована компиляция TypeScript

### 3. Конфигурация для Render.com
- `render.yaml` для автоматического деплоя
- Переменные окружения настроены
- Health check endpoint

## 🔧 Команды для сборки

### Локальная сборка:
```bash
# Production сборка
npm run build:prod

# Запуск production версии
npm run start:prod

# Обычная сборка (с source maps)
npm run build
```

### На Render.com:
- **Build Command**: `npm ci --include=dev && npm run build:prod`
- **Start Command**: `npm run start:prod`

## 📊 Управление логированием

### Переменная окружения DEBUG:

| Значение | Уровень логирования | Описание |
|----------|-------------------|----------|
| `false` | ERROR, WARN, LOG | Production режим, минимальные логи |
| `true` или `1` | + DEBUG | Добавляет детализацию Telegram updates |
| `verbose` или `2` | + VERBOSE | Максимальная детализация |

### Примеры логов:

**DEBUG=false:**
```
2024-08-18T09:55:00.000Z [LOG] [Bootstrap] 🚀 Запуск Telegram бота...
2024-08-18T09:55:01.000Z [LOG] [Bootstrap] ✅ Telegram бот запущен на порту 3000
```

**DEBUG=true:**
```
2024-08-18T09:55:00.000Z [LOG] [Bootstrap] 🚀 Запуск Telegram бота...
2024-08-18T09:55:00.001Z [DEBUG] [Bootstrap] Режим отладки: true
2024-08-18T09:55:00.002Z [DEBUG] [Bootstrap] Node.js версия: v22.17.1
2024-08-18T09:55:00.003Z [DEBUG] [Bootstrap] NODE_ENV: production
2024-08-18T09:55:01.000Z [LOG] [Bootstrap] ✅ Telegram бот запущен на порту 3000
2024-08-18T09:55:01.001Z [DEBUG] [Bootstrap] Webhook путь: https://your-app.onrender.com
2024-08-18T09:55:01.002Z [DEBUG] [Bootstrap] База данных: подключена
2024-08-18T09:55:01.003Z [DEBUG] [Bootstrap] Redis: подключен
2024-08-18T09:55:30.000Z [DEBUG] [Webhook] Telegram Update: type=message, userId=123456789, username=user123, text="/start", callback=""
```

**DEBUG=verbose:**
```
2024-08-18T09:55:30.000Z [VERBOSE] [Webhook] Full update: {
  "update_id": 123456789,
  "message": {
    "message_id": 1,
    "from": {
      "id": 123456789,
      "is_bot": false,
      "first_name": "User",
      "username": "user123"
    },
    "chat": {
      "id": 123456789,
      "first_name": "User",
      "username": "user123",
      "type": "private"
    },
    "date": 1734567890,
    "text": "/start"
  }
}
```

## 🔍 Мониторинг на Render.com

### Включение подробного логирования:
1. Зайдите в настройки сервиса на Render.com
2. Добавьте переменную окружения: `DEBUG=true`
3. Перезапустите сервис
4. Проверьте логи в разделе "Logs"

### Health Check:
```bash
curl https://your-app-name.onrender.com/health
```

## 📁 Структура файлов

```
v2/
├── src/
│   ├── logger/
│   │   ├── logger.service.ts    # Система логирования
│   │   └── logger.module.ts     # Модуль логгера
│   ├── config/
│   │   └── configuration.ts     # Конфигурация приложения
│   └── main.ts                  # Обновлен с новым логгером
├── tsconfig.prod.json          # Production конфигурация TypeScript
├── render.yaml                 # Конфигурация Render.com
├── PRODUCTION_SETUP.md         # Документация по настройке
└── README_PRODUCTION.md        # Эта документация
```

## 🚨 Важные моменты

1. **Переменная DEBUG** управляет детализацией логов без пересборки
2. **Production сборка** оптимизирована для минимального размера
3. **Health check** доступен по адресу `/health`
4. **Все секреты** должны быть установлены через интерфейс Render.com
5. **Логи в реальном времени** доступны в разделе "Logs" на Render.com

## 🔧 Отладка проблем

### Если бот не отвечает:
1. Проверьте логи: `DEBUG=true`
2. Убедитесь, что webhook настроен правильно
3. Проверьте подключение к базе данных и Redis

### Если логи не отображаются:
1. Убедитесь, что переменная `DEBUG` установлена
2. Перезапустите сервис
3. Проверьте, что LoggerModule подключен в app.module.ts

### Производительность:
- В production режиме логирование минимально
- Source maps отключены для экономии памяти
- Код оптимизирован для быстрого выполнения
