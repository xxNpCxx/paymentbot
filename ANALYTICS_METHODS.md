# 📊 Методы аналитики Mixpanel

## 🔧 Основные методы

### 1. Отправка событий

#### `track(eventName, properties)`
Отправляет событие с проверкой на undefined названия.
```javascript
analytics.track('button_click', {
  user_id: 123456789,
  button_name: 'buy_btc'
});
```

#### `trackUserEvent(eventName, userId, properties)`
Отправляет событие с данными пользователя.
```javascript
analytics.trackUserEvent('session_start', 123456789, {
  username: 'user123',
  platform: 'telegram'
});
```

#### `trackUserEventWithDetails(eventName, userId, username, properties)`
Отправляет событие с полными данными пользователя.
```javascript
analytics.trackUserEventWithDetails('button_click', 123456789, 'user123', {
  button_name: 'buy_btc',
  action_type: 'start_purchase'
});
```

### 2. Отслеживание пользователей

#### `trackSessionStart(userId, username)`
Отслеживает начало сессии пользователя.
```javascript
analytics.trackSessionStart(123456789, 'user123');
```

#### `trackButtonClick(userId, buttonName, context)`
Отслеживает нажатие кнопки.
```javascript
analytics.trackButtonClick(123456789, 'buy_btc', {
  currency: 'BTC',
  action_type: 'start_purchase'
});
```

#### `trackButtonClickWithDetails(userId, username, buttonName, context)`
Отслеживает нажатие кнопки с деталями пользователя.
```javascript
analytics.trackButtonClickWithDetails(123456789, 'user123', 'buy_btc', {
  currency: 'BTC',
  action_type: 'start_purchase'
});
```

### 3. Отслеживание покупок

#### `trackPurchaseStart(userId, currency, amount)`
Отслеживает начало процесса покупки.
```javascript
analytics.trackPurchaseStart(123456789, 'BTC', 0.001);
```

#### `trackPurchaseStep(userId, step, currency, stepData)`
Отслеживает шаг в процессе покупки.
```javascript
analytics.trackPurchaseStep(123456789, 'amount_entered', 'BTC', {
  amount: 0.001,
  totalRub: 50000
});
```

#### `trackPurchaseComplete(userId, currency, amount, success, error)`
Отслеживает завершение покупки.
```javascript
analytics.trackPurchaseComplete(123456789, 'BTC', 0.001, true);
```

#### `trackStepTime(userId, step, currency, timeSpentMs)`
Отслеживает время, проведенное на шаге.
```javascript
analytics.trackStepTime(123456789, 'amount_entered', 'BTC', 5000);
```

### 4. Отслеживание ошибок

#### `trackError(userId, error, context)`
Отслеживает ошибки пользователя.
```javascript
analytics.trackError(123456789, new Error('Invalid amount'), {
  step: 'amount',
  currency: 'BTC'
});
```

## 🆕 Новые методы с username

### 1. Установка свойств пользователя

#### `setUserProperties(userId, properties)` - с userId как distinct_id
```javascript
analytics.setUserProperties(123456789, {
  username: 'user123',
  has_username: true,
  first_seen: '2025-07-05T10:00:00Z',
  platform: 'telegram'
});
```

#### `setUserPropertiesWithUsername(userId, username, properties)` - с username как distinct_id
```javascript
analytics.setUserPropertiesWithUsername(123456789, 'user123', {
  user_type: 'premium',
  registration_date: '2025-07-05T10:00:00Z',
  platform: 'telegram'
});
```

**Преимущества:**
- Username как distinct_id для лучшей читаемости
- Автоматический fallback на userId если username отсутствует
- Отдельное событие `user_properties_set_with_username` для отслеживания

### 2. Увеличение свойств пользователя

#### `incrementUserProperty(userId, property, value)` - с userId как distinct_id
```javascript
analytics.incrementUserProperty(123456789, 'purchase_count', 1);
analytics.incrementUserProperty(123456789, 'button_clicks', 5);
```

#### `incrementUserPropertyWithUsername(userId, username, property, value)` - с username как distinct_id
```javascript
analytics.incrementUserPropertyWithUsername(123456789, 'user123', 'purchase_count', 1);
analytics.incrementUserPropertyWithUsername(123456789, 'user123', 'button_clicks', 5);
```

**Преимущества:**
- Username как distinct_id для лучшей читаемости
- Автоматический fallback на userId если username отсутствует
- Отдельное событие `user_property_incremented_with_username` для отслеживания

## 📊 События в Mixpanel

### Основные события
- `session_start` - начало сессии
- `button_click` - нажатие кнопки
- `purchase_start` - начало покупки
- `purchase_step` - шаг покупки
- `purchase_complete` - завершение покупки
- `error` - ошибки пользователя

### События свойств пользователя
- `user_properties_set` - установка свойств с userId
- `user_properties_set_with_username` - установка свойств с username
- `user_property_incremented` - увеличение свойств с userId
- `user_property_incremented_with_username` - увеличение свойств с username

## 🔍 JQL запросы для анализа

### Анализ пользователей с username
```javascript
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-05'
  })
  .filter(e => e.event && e.event.includes('with_username'))
  .groupBy(['event'], function(events) {
    return {
      count: events.length,
      sample: events.slice(0, 2).map(e => ({
        event: e.event,
        distinct_id: e.distinct_id,
        properties: e.properties
      }))
    };
  });
}
```

### Сравнение методов
```javascript
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-05'
  })
  .filter(e => e.event && (
    e.event === 'user_properties_set' ||
    e.event === 'user_properties_set_with_username'
  ))
  .groupBy(['event'], function(events) {
    return {
      count: events.length,
      distinct_users: events.map(e => e.distinct_id).unique().length
    };
  });
}
```

## 💡 Рекомендации по использованию

### Когда использовать userId методы:
- Для всех основных событий (кнопки, покупки, ошибки)
- Когда username может отсутствовать
- Для максимальной производительности

### Когда использовать username методы:
- Для установки свойств пользователя при регистрации
- Для увеличения счетчиков пользователя
- Когда нужна лучшая читаемость в аналитике

### Автоматический выбор в коде:
```javascript
// В обработчике /start
if (username) {
  analytics.setUserPropertiesWithUsername(userId, username, properties);
} else {
  analytics.setUserProperties(userId, properties);
}
``` 