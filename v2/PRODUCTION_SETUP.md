# 🚀 Production Setup для Render.com

## Переменные окружения

Создайте файл `.env` в корне проекта со следующими переменными:

```env
# Основные настройки
NODE_ENV=production
PORT=3000

# Telegram Bot
BOT_TOKEN=your_telegram_bot_token_here
WEBHOOK_URL=https://your-app-name.onrender.com

# База данных PostgreSQL
DATABASE_URL=postgresql://username:password@host:port/database

# Redis
REDIS_URL=redis://username:password@host:port

# Администратор
ADMIN_USER_ID=your_telegram_user_id

# Режим отладки (управляет детализацией логов)
# false - только основные логи (ERROR, WARN, LOG)
# true или 1 - добавляет DEBUG логи
# verbose или 2 - максимальная детализация (включая VERBOSE)
DEBUG=false
```

## Управление режимом отладки

### Уровни логирования:

1. **DEBUG=false** (по умолчанию)
   - Только основные логи: ERROR, WARN, LOG
   - Минимальное потребление ресурсов
   - Подходит для production

2. **DEBUG=true** или **DEBUG=1**
   - Добавляет DEBUG логи
   - Подробная информация о Telegram updates
   - Логирование SQL запросов
   - Логирование Redis операций

3. **DEBUG=verbose** или **DEBUG=2**
   - Максимальная детализация
   - Полные JSON объекты Telegram updates
   - Детальные трейсы ошибок
   - Подходит для отладки проблем

## Команды для сборки

### Локальная сборка:
```bash
npm run build:prod
npm run start:prod
```

### На Render.com:
- Build Command: `npm install && npm run build:prod`
- Start Command: `npm run start:prod`

## Мониторинг и логи

### Включение подробного логирования:
1. В настройках Render.com установите переменную `DEBUG=true`
2. Перезапустите сервис
3. Проверьте логи в разделе "Logs"

### Полезные команды для отладки:
```bash
# Проверка статуса приложения
curl https://your-app-name.onrender.com/health

# Просмотр логов в реальном времени
# (через интерфейс Render.com)
```

## Безопасность

- Все секретные переменные (BOT_TOKEN, DATABASE_URL, etc.) должны быть установлены через интерфейс Render.com
- Не коммитьте `.env` файл в репозиторий
- Используйте HTTPS для всех внешних соединений

## Производительность

- В production режиме отключены source maps
- Оптимизирована компиляция TypeScript
- Минимальное потребление памяти
- Автоматическое масштабирование на Render.com
