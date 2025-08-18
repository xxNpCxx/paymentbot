# 🚀 Быстрое развертывание на Render.com

## 1. Подготовка к деплою

### Убедитесь, что у вас есть:
- [ ] Аккаунт на Render.com
- [ ] Telegram Bot Token от @BotFather
- [ ] PostgreSQL база данных (можно создать на Render.com)
- [ ] Redis (можно создать на Render.com)

## 2. Создание сервиса на Render.com

1. Зайдите на [render.com](https://render.com)
2. Нажмите "New +" → "Web Service"
3. Подключите ваш GitHub репозиторий
4. Выберите ветку `main` или `master`

## 3. Настройка переменных окружения

В настройках сервиса добавьте следующие переменные:

### Обязательные:
```
NODE_ENV=production
PORT=3000
BOT_TOKEN=your_telegram_bot_token
DATABASE_URL=postgresql://username:password@host:port/database
REDIS_URL=redis://username:password@host:port
WEBHOOK_URL=https://your-app-name.onrender.com
ADMIN_USER_ID=your_telegram_user_id
```

### Опциональные (для отладки):
```
DEBUG=false          # или true, или verbose
```

## 4. Настройка команд сборки

### Build Command:
```bash
npm ci --include=dev && npm run build:prod
```

### Start Command:
```bash
npm run start:prod
```

## 5. Настройка Telegram Webhook

После деплоя настройте webhook:

```bash
curl -X POST "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook" \
     -H "Content-Type: application/json" \
     -d '{"url": "https://your-app-name.onrender.com/webhook"}'
```

## 6. Проверка работоспособности

### Health Check:
```bash
curl https://your-app-name.onrender.com/health
```

### Проверка логов:
1. Зайдите в раздел "Logs" на Render.com
2. Убедитесь, что видите сообщение "✅ Telegram бот запущен"

## 7. Включение отладки (при необходимости)

Если нужно подробное логирование:

1. В настройках сервиса установите `DEBUG=true`
2. Перезапустите сервис
3. Проверьте логи - должны появиться DEBUG сообщения

## 8. Мониторинг

### Полезные команды:
```bash
# Проверка статуса webhook
curl "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getWebhookInfo"

# Получение информации о боте
curl "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getMe"
```

## 🚨 Частые проблемы

### Бот не отвечает:
1. Проверьте логи на Render.com
2. Убедитесь, что webhook настроен правильно
3. Проверьте переменные окружения

### Ошибки подключения к БД:
1. Проверьте DATABASE_URL
2. Убедитесь, что база данных доступна
3. Проверьте SSL настройки

### Медленная работа:
1. Установите `DEBUG=false` для production
2. Проверьте план Render.com (Starter может быть медленным)
3. Оптимизируйте запросы к базе данных

## 📞 Поддержка

Если возникли проблемы:
1. Проверьте логи с `DEBUG=true`
2. Убедитесь, что все переменные окружения установлены
3. Проверьте документацию в `README_PRODUCTION.md`
