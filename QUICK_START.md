# 🚀 Быстрый запуск Telegram-бота

## 1. Настройка переменных окружения

```bash
# Создать файл .env
node setup_env.js

# Проверить конфигурацию
node test_env_config.js
```

## 2. Заполнение .env файла

Откройте файл `.env` и замените значения:

```env
# ОБЯЗАТЕЛЬНО: Получите у @BotFather
BOT_TOKEN=1234567890:ABCdefGHIjklMNOpqrsTUVwxyz

# ОБЯЗАТЕЛЬНО: Username оператора
OPERATOR_USERNAME=admin

# ОПЦИОНАЛЬНО: Chat ID оператора
OPERATOR_CHAT_ID=123456789

# ОПЦИОНАЛЬНО: Токен Mixpanel
MIXPANEL_TOKEN=ea204e6aa617a10143a66e805c84791c

# ОПЦИОНАЛЬНО: URL для деплоя
WEBHOOK_URL=https://your-app.onrender.com
```

## 3. Получение BOT_TOKEN

1. Найдите @BotFather в Telegram
2. Отправьте `/newbot`
3. Следуйте инструкциям
4. Скопируйте токен в `.env`

## 4. Запуск бота

```bash
# Режим разработки
npm run dev

# Продакшн
npm start
```

## 5. Проверка работы

1. Найдите вашего бота в Telegram
2. Отправьте `/start`
3. Проверьте работу кнопок

## 🔧 Полезные команды

```bash
# Тестирование аналитики
node test_bot_analytics.js

# Проверка конфигурации
node test_env_config.js

# Создание .env заново
node setup_env.js
```

## 📊 Аналитика

Бот автоматически отправляет данные в Mixpanel:
- Нажатия кнопок
- Шаги покупки
- Ошибки пользователей

## 🚀 Деплой на Render

1. Подключите репозиторий к Render
2. Установите переменные окружения
3. Команда: `npm start`
4. Порт: `3000`

## ❗ Важно

- Файл `.env` уже в `.gitignore`
- Не коммитьте токены в git
- Регулярно обновляйте токены 