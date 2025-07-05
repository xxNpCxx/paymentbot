# Настройка переменных окружения

## Создание файла .env

1. Скопируйте содержимое `env_template.txt` в новый файл `.env`
2. Заполните все необходимые переменные

## Обязательные переменные

### BOT_TOKEN
Токен вашего Telegram-бота, полученный от @BotFather
```
BOT_TOKEN=1234567890:ABCdefGHIjklMNOpqrsTUVwxyz
```

### OPERATOR_USERNAME
Username оператора (без @)
```
OPERATOR_USERNAME=your_operator_username
```

### OPERATOR_CHAT_ID (опционально)
Chat ID оператора для прямого сообщения
```
OPERATOR_CHAT_ID=123456789
```

### MIXPANEL_TOKEN
Токен для аналитики Mixpanel
```
MIXPANEL_TOKEN=ea204e6aa617a10143a66e805c84791c
```

## Переменные для деплоя

### PORT
Порт для запуска сервера (по умолчанию 3000)
```
PORT=3000
```

### WEBHOOK_URL
URL для webhook (для Render.com)
```
WEBHOOK_URL=https://your-app-name.onrender.com
```

### NODE_ENV
Окружение (development/production)
```
NODE_ENV=production
```

## Как получить BOT_TOKEN

1. Найдите @BotFather в Telegram
2. Отправьте команду `/newbot`
3. Следуйте инструкциям
4. Скопируйте полученный токен

## Как получить OPERATOR_CHAT_ID

1. Добавьте бота в чат с оператором
2. Отправьте команду `/getchatid` боту
3. Скопируйте полученный chat_id

## Безопасность

⚠️ **ВАЖНО:**
- Никогда не коммитьте файл `.env` в git
- Добавьте `.env` в `.gitignore`
- Храните токены в безопасном месте
- Регулярно обновляйте токены

## Пример готового файла .env

```env
# Telegram Bot Configuration
BOT_TOKEN=1234567890:ABCdefGHIjklMNOpqrsTUVwxyz

# Operator Configuration
OPERATOR_USERNAME=admin
OPERATOR_CHAT_ID=123456789

# Mixpanel Analytics
MIXPANEL_TOKEN=ea204e6aa617a10143a66e805c84791c

# Server Configuration
PORT=3000
WEBHOOK_URL=https://my-bot.onrender.com

# Environment
NODE_ENV=production
``` 