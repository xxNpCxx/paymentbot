import mixpanel from 'mixpanel';

console.log('🔍 Проверка статуса Mixpanel...');

const TOKEN = 'ea204e6aa617a10143a66e805c84791c';
const instance = mixpanel.init(TOKEN);

console.log('1. Проверка инициализации:', instance ? '✅ OK' : '❌ FAILED');

// Отправляем простое событие для проверки
try {
  console.log('\n2. Отправляем тестовое событие...');
  
  instance.track('status_check', {
    distinct_id: 'test_user_999',
    timestamp: new Date().toISOString(),
    message: 'Проверка статуса Mixpanel',
    test: true
  });
  
  console.log('✅ Событие отправлено');
} catch (error) {
  console.error('❌ Ошибка отправки:', error);
}

// Проверяем конфигурацию
console.log('\n3. Конфигурация Mixpanel:');
console.log('   - Token:', TOKEN);
console.log('   - Token length:', TOKEN.length);
console.log('   - Token format:', TOKEN.match(/^[a-f0-9]{32}$/) ? '✅ Valid' : '❌ Invalid');

// Создаем простой JQL запрос для проверки
const jqlQuery = `
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-05'
  })
  .filter(e => e.event === 'status_check' || e.event === 'button_click' || e.event === 'purchase_start')
  .groupBy([], function(events) {
    return {
      total_events: events.length,
      events: events.map(e => ({
        event: e.event,
        distinct_id: e.distinct_id,
        timestamp: e.properties && e.properties.timestamp
      }))
    };
  });
}
`;

console.log('\n4. JQL запрос для проверки:');
console.log(jqlQuery);

console.log('\n📊 Что проверить в Mixpanel:');
console.log('   1. Перейдите в Query Builder');
console.log('   2. Вставьте JQL запрос выше');
console.log('   3. Запустите запрос');
console.log('   4. Если результат пустой - проблема с проектом/токеном');
console.log('   5. Если есть события - проблема с отображением в Insights'); 