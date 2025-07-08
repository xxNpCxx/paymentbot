# Telegram Payment Bot

Telegram-бот для обмена криптовалют с интеграцией аналитики Mixpanel.

## 🚀 Быстрый старт

### 1. Установка зависимостей
```bash
npm install
```

### 2. Настройка переменных окружения
```bash
node setup_env.js
```

### 3. Редактирование .env файла
Откройте файл `.env` и заполните необходимые переменные:

```env
# Обязательные
BOT_TOKEN=your_telegram_bot_token_here
OPERATOR_USERNAME=@your_operator_username

# Опциональные
OPERATOR_CHAT_ID=your_operator_chat_id_here
MIXPANEL_TOKEN=your_mixpanel_token_here
WEBHOOK_URL=https://your-app-name.onrender.com
```

### 4. Запуск в режиме разработки
```bash
npm run dev
```

### 5. Запуск в продакшене
```bash
npm start
```

## 📋 Требования

- Node.js 18+
- Telegram Bot Token
- Mixpanel Token (опционально)

## 🔧 Настройка

### Получение BOT_TOKEN
1. Найдите @BotFather в Telegram
2. Отправьте команду `/newbot`
3. Следуйте инструкциям
4. Скопируйте полученный токен

### Получение OPERATOR_CHAT_ID
1. Добавьте бота в чат с оператором
2. Отправьте команду `/getchatid` боту
3. Скопируйте полученный chat_id

### Настройка Mixpanel
1. Создайте проект в Mixpanel
2. Получите токен проекта
3. Добавьте токен в переменную `MIXPANEL_TOKEN`

## 🏗️ Архитектура

```
src/
├── bot.js              # Основной файл бота
├── config.js           # Конфигурация
├── analytics.js        # Аналитика Mixpanel
├── keyboards.js        # Клавиатуры
├── utils.js           # Утилиты
└── handlers/
    ├── menu.js        # Обработчики меню
    └── buy.js         # Обработчики покупки
```

## 📊 Аналитика

Бот интегрирован с Mixpanel для отслеживания:
- Нажатий кнопок
- Шагов покупки
- Времени на каждом шаге
- Ошибок пользователей
- Активности пользователей

### JQL запросы для анализа

```javascript
// Воронка конверсии
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-05'
  })
  .filter(e => e.event && (
    e.event === 'session_start' ||
    e.event === 'button_click' ||
    e.event === 'purchase_step' ||
    e.event === 'purchase_complete'
  ))
  .groupBy(['event'], function(events) {
    return {
      count: events.length
    };
  });
}
```

## 🚀 Деплой

### Render.com
1. Подключите репозиторий к Render
2. Установите переменные окружения
3. Укажите команду запуска: `npm start`
4. Укажите порт: `3000`

### Переменные окружения для деплоя
```env
BOT_TOKEN=your_bot_token
OPERATOR_USERNAME=@your_operator
OPERATOR_CHAT_ID=your_chat_id
MIXPANEL_TOKEN=your_mixpanel_token
NODE_ENV=production
WEBHOOK_URL=https://your-app.onrender.com
```

## 🧪 Тестирование

### Запуск тестов
```bash
npm test
```

### Тестирование аналитики
```bash
node test_bot_analytics.js
```

## 📝 Команды бота

- `/start` - Начало работы
- `/getchatid` - Получение chat_id (только для оператора)

## 🔒 Безопасность

- Файл `.env` добавлен в `.gitignore`
- Токены хранятся в переменных окружения
- Валидация входных данных
- Обработка ошибок

## 📞 Поддержка

При возникновении проблем:
1. Проверьте логи в консоли
2. Убедитесь в правильности токенов
3. Проверьте настройки webhook
4. Обратитесь к оператору через бота

## 📄 Лицензия

MIT License

---

## Реферальная система (v1, lowdb)

- Все связи между пригласившим и приглашённым хранятся в `data/referrals.json` через lowdb.
- Генерация ссылки: https://t.me/YourBot?start=USER_ID
- При старте с параметром (`/start 123456`) связь сохраняется, если это не самореферал.
- Команда `/my_referrals` показывает число приглашённых и вашу ссылку.
- Код: см. `src/utils.js` и `src/handlers/menu.js`

### Миграция на MongoDB (будущее)

1. Заменить функции из `utils.js` на аналоги для MongoDB (структура: `{ referrerId: [referredId, ...] }`)
2. Перенести данные из `data/referrals.json` в коллекцию MongoDB
3. Проверить обработку ошибок и fallback
4. Логика команд и API останется прежней

---
