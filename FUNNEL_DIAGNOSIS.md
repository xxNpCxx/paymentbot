# Диагностика проблем с воронкой покупок

## Проблема
В воронке отображается только событие `purchase_start`, хотя в логах видно, что отправляются все события.

## Возможные причины

### 1. Неправильные названия событий в воронке
Проверьте, что в настройках воронки указаны правильные названия событий:
- `purchase_start` - начало покупки
- `purchase_step` - шаги покупки (с фильтром по `properties.step`)
- `purchase_complete` - завершение покупки
- `purchase_cancelled` - отмена покупки

### 2. Неправильная фильтрация
В воронке нужно правильно настроить фильтры для события `purchase_step`:
- Для шага "Ввод суммы": `properties.step = 'amount_entered'`
- Для шага "Ввод кошелька": `properties.step = 'wallet_entered'`
- Для шага "Подтверждение": `properties.step = 'confirm_clicked'`

### 3. Проблемы с временными рамками
События могут быть за пределами выбранного периода в воронке.

## Диагностические запросы

### 1. Проверка всех событий воронки
```sql
-- check_funnel_events.jql
SELECT 
  event,
  COUNT(*) as event_count,
  COUNT(DISTINCT distinct_id) as unique_users
FROM events 
WHERE time >= NOW() - INTERVAL 24 HOUR
  AND (
    event = 'purchase_start' OR
    event = 'purchase_step' OR
    event = 'purchase_complete' OR
    event = 'purchase_cancelled'
  )
GROUP BY event
ORDER BY event_count DESC;
```

### 2. Проверка пути конкретного пользователя
```sql
-- check_user_journey.jql
SELECT 
  event,
  properties.step as step,
  properties.currency as currency,
  time
FROM events 
WHERE time >= NOW() - INTERVAL 24 HOUR
  AND distinct_id = '161693997'
  AND (
    event = 'purchase_start' OR
    event = 'purchase_step' OR
    event = 'purchase_complete' OR
    event = 'purchase_cancelled'
  )
ORDER BY time ASC;
```

### 3. Правильная воронка
```sql
-- correct_funnel.jql
SELECT 
  distinct_id,
  COUNT(CASE WHEN event = 'purchase_start' THEN 1 END) as purchase_start,
  COUNT(CASE WHEN event = 'purchase_step' AND properties.step = 'amount_entered' THEN 1 END) as amount_entered,
  COUNT(CASE WHEN event = 'purchase_step' AND properties.step = 'wallet_entered' THEN 1 END) as wallet_entered,
  COUNT(CASE WHEN event = 'purchase_step' AND properties.step = 'confirm_clicked' THEN 1 END) as confirm_clicked,
  COUNT(CASE WHEN event = 'purchase_complete' THEN 1 END) as purchase_complete,
  COUNT(CASE WHEN event = 'purchase_cancelled' THEN 1 END) as purchase_cancelled
FROM events 
WHERE time >= NOW() - INTERVAL 24 HOUR
  AND (
    event = 'purchase_start' OR
    event = 'purchase_step' OR
    event = 'purchase_complete' OR
    event = 'purchase_cancelled'
  )
GROUP BY distinct_id
ORDER BY MIN(time) DESC;
```

## Настройка воронки в Mixpanel

### Шаг 1: Создание воронки
1. Перейдите в раздел "Funnels"
2. Нажмите "New Funnel"
3. Выберите период времени (последние 24 часа)

### Шаг 2: Настройка событий
1. **Событие 1**: `purchase_start`
2. **Событие 2**: `purchase_step` с фильтром `properties.step = 'amount_entered'`
3. **Событие 3**: `purchase_step` с фильтром `properties.step = 'wallet_entered'`
4. **Событие 4**: `purchase_step` с фильтром `properties.step = 'confirm_clicked'`
5. **Событие 5**: `purchase_complete`

### Шаг 3: Дополнительные настройки
- **Conversion Window**: 30 минут
- **Step Order**: Sequential (строгий порядок)
- **Group By**: None (или по валюте, если нужно)

## Проверка результатов

После настройки воронки проверьте:
1. Все ли события отображаются
2. Правильные ли конверсии между шагами
3. Соответствуют ли данные логам бота

## Альтернативный подход

Если воронка не работает, используйте JQL-запрос `correct_funnel.jql` для получения данных воронки вручную. 