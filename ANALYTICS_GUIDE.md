# Руководство по аналитике Mixpanel

## Обзор

В проекте интегрирована аналитика Mixpanel для отслеживания поведения пользователей и эффективности работы приложения.

## Установленные события

### Основные события пользователя

1. **session_start** - Начало сессии пользователя
   - `user_id` - ID пользователя Telegram
   - `username` - Username пользователя
   - `session_id` - Уникальный ID сессии

2. **button_click** - Нажатие на кнопку
   - `button_name` - Название кнопки
   - `button_type` - Тип кнопки (purchase, sell, support, info, navigation, cancel, payment, confirmation, other)
   - `button_category` - Категория кнопки (purchase_flow, sell_flow, help, information, navigation, general)
   - `action_type` - Тип действия (start_purchase, contact_support, view_rules, sell_request, cancel_purchase, return_to_main_menu, proceed_to_payment, confirm_purchase)
   - `user_id` - ID пользователя
   - `username` - Username пользователя (если есть)
   - `has_username` - Есть ли у пользователя username

### События покупки

3. **purchase_start** - Начало процесса покупки
   - `currency` - Выбранная валюта (BTC, XMR, LTC, USDT, ETH)
   - `amount` - Сумма (если указана)
   - `step` - Шаг процесса

4. **purchase_step** - Переход между шагами покупки
   - `step` - Название шага (enter, amount_entered, wallet_entered, pay_button_clicked, confirm_clicked)
   - `currency` - Валюта
   - Дополнительные данные в зависимости от шага

5. **purchase_complete** - Завершение покупки
   - `currency` - Валюта
   - `amount` - Сумма
   - `success` - Успешность операции
   - `error` - Сообщение об ошибке (если есть)

### События времени

6. **step_time** - Время, проведённое на шаге
   - `step` - Название шага
   - `currency` - Валюта
   - `time_spent_ms` - Время в миллисекундах
   - `time_spent_seconds` - Время в секундах

### События поддержки

7. **support_request** - Обращение в поддержку
   - `reason` - Причина обращения

8. **rules_view** - Просмотр правил

9. **sell_request** - Заявка на продажу
   - `currency` - Валюта

### События ошибок

10. **error** - Ошибки в приложении
    - `error_message` - Сообщение об ошибке
    - `error_stack` - Стек ошибки
    - `context` - Контекст ошибки
    - `username` - Username пользователя (если есть)

## Использование в коде

### Базовое отслеживание события

```javascript
import analytics from './analytics.js';

// Простое событие
analytics.track('custom_event', { property: 'value' });

// Событие с пользователем
analytics.trackUserEvent('user_action', userId, { action: 'click' });
```

### Отслеживание покупки

```javascript
// Начало покупки
analytics.trackPurchaseStart(userId, 'BTC', 0.001);

// Шаг покупки
analytics.trackPurchaseStep(userId, 'amount_entered', 'BTC', { amount: 0.001 });

// Завершение покупки
analytics.trackPurchaseComplete(userId, 'BTC', 0.001, true);

// Отслеживание нажатия кнопки с деталями пользователя
analytics.trackButtonClickWithDetails(userId, username, 'buy_BTC', {
  action_type: 'start_purchase',
  currency: 'BTC'
});
```

### Отслеживание времени

```javascript
const startTime = Date.now();
// ... выполнение действий ...
const timeSpent = Date.now() - startTime;
analytics.trackStepTime(userId, 'purchase_complete', 'BTC', timeSpent);
```

### Отслеживание ошибок

```javascript
try {
  // код, который может вызвать ошибку
} catch (error) {
  analytics.trackError(userId, error, { context: 'purchase_flow' });
}
```

## Настройка в Mixpanel

### Создание воронки конверсии

1. Перейдите в Mixpanel Dashboard
2. Создайте новую воронку с событиями:
   - `purchase_start`
   - `purchase_step` (фильтр: step = "amount_entered")
   - `purchase_step` (фильтр: step = "wallet_entered")
   - `purchase_complete` (фильтр: success = true)

### Анализ времени

Создайте график с событием `step_time` для анализа времени, которое пользователи тратят на каждом шаге.

### Сегментация пользователей

Используйте свойства пользователя для сегментации:
- По валюте (`currency`)
- По количеству покупок
- По времени в приложении

## Метрики для отслеживания

### Ключевые показатели эффективности (KPI)

1. **Конверсия покупок**
   - Отношение завершённых покупок к начатым
   - Формула: `purchase_complete / purchase_start`

2. **Время до покупки**
   - Среднее время от начала до завершения покупки
   - Событие: `step_time` с step = "purchase_complete"

3. **Drop-off по шагам**
   - Процент пользователей, покидающих процесс на каждом шаге
   - Анализ через воронку конверсии

4. **Популярность валют**
   - Какая валюта выбирается чаще всего
   - Событие: `purchase_start` по полю `currency`

5. **Активность пользователей с username vs без username**
   - Сравнение поведения пользователей с username и без него
   - Событие: `button_click` по полю `has_username`

6. **Популярные кнопки**
   - Какие кнопки нажимаются чаще всего
   - Событие: `button_click` по полю `button_name`

7. **Типы действий пользователей**
   - Анализ по полю `action_type` в событии `button_click`

### Метрики поддержки

1. **Частота обращений в поддержку**
   - Событие: `support_request`

2. **Просмотры правил**
   - Событие: `rules_view`

## Мониторинг и алерты

### Настройка алертов

1. **Высокий процент ошибок**
   - Алерт при увеличении события `error` более чем на 10%

2. **Падение конверсии**
   - Алерт при снижении конверсии покупок более чем на 5%

3. **Увеличение времени покупки**
   - Алерт при увеличении среднего времени покупки более чем на 20%

## Безопасность

- Все данные пользователей анонимизированы
- Не передаются личные данные (номера телефонов, адреса кошельков)
- Используется только ID пользователя Telegram для идентификации

## Расширение аналитики

Для добавления новых событий:

1. Добавьте метод в класс `Analytics` в `src/analytics.js`
2. Вызовите метод в соответствующем обработчике
3. Обновите документацию
4. Настройте отображение в Mixpanel Dashboard 