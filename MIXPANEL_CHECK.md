# 🔍 Как проверить события в Mixpanel

## 📋 Быстрая проверка

### 1. Откройте Mixpanel
- Войдите в свой аккаунт Mixpanel
- Выберите проект с токеном: `ea204e6aa617a10143a66e805c84791c`

### 2. Перейдите в Query
- В левом меню найдите "Query"
- Нажмите "New Query"

### 3. Вставьте JQL запрос

#### Для проверки всех событий за сегодня:
```javascript
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-06'
  })
  .groupBy(['event'], function(events) {
    return {
      count: events.length,
      sample: events.slice(0, 3).map(e => ({
        event: e.event,
        distinct_id: e.distinct_id,
        properties: e.properties,
        time: e.time
      }))
    };
  });
}
```

#### Для проверки тестовых событий:
```javascript
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-06'
  })
  .filter(e => e.properties && e.properties.test_id === 'test_1751756883311')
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

### 4. Запустите запрос
- Нажмите кнопку "Run"
- Дождитесь результатов

## 📊 Что должно прийти

### События с username (distinct_id = username):
- `user_properties_set_with_username`
- `user_property_incremented_with_username`

### События с userId (distinct_id = userId):
- `user_properties_set`
- `user_property_incremented`
- `session_start`
- `button_click`
- `purchase_step`

## 🔍 Проверка distinct_id

### События с username должны иметь:
- `distinct_id`: `test_user_live` или `bot_test_user`
- `properties.user_id`: числовой ID
- `properties.username`: строковый username

### События с userId должны иметь:
- `distinct_id`: числовой ID (например, `123456789`)
- `properties.user_id`: тот же числовой ID

## ❌ Если события не приходят

### 1. Проверьте проект
- Убедитесь, что вы в правильном проекте
- Проверьте токен: `ea204e6aa617a10143a66e805c84791c`

### 2. Проверьте дату
- Измените даты в запросе на сегодняшнюю

### 3. Проверьте настройки проекта
- Убедитесь, что проект активен
- Проверьте настройки Data Settings

### 4. Запустите тест заново
```bash
node test_mixpanel_live.js
```

## 📈 Live View

### Для просмотра событий в реальном времени:
1. Перейдите в "Live View"
2. Смотрите события по мере их поступления
3. Фильтруйте по event name

## 🎯 Ожидаемые результаты

### Успешный результат:
- События приходят с правильными названиями
- distinct_id соответствует типу события
- Свойства содержат все необходимые данные

### Проблемы:
- События с названием "undefined" - проблема с токеном/проектом
- Пустой результат - события не доходят до Mixpanel
- Неправильные distinct_id - проблема в коде

## 📞 Если нужна помощь

1. Проверьте логи в консоли
2. Запустите диагностику: `node final_diagnosis.js`
3. Проверьте токен: `node check_token_validity.js` 