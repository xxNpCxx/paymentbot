import mixpanel from 'mixpanel';

console.log('🔍 Тестирование подключения к Mixpanel...');

const TOKEN = 'ea204e6aa617a10143a66e805c84791c';

// Тест 1: Проверка инициализации
console.log('\n1. Проверка инициализации...');
const instance = mixpanel.init(TOKEN);
console.log('Instance:', instance ? '✅ OK' : '❌ FAILED');

// Тест 2: Отправка простого события
console.log('\n2. Отправка простого события...');
try {
  instance.track('connection_test', {
    distinct_id: 'test_user_connection',
    timestamp: new Date().toISOString(),
    message: 'Тест подключения к Mixpanel',
    token: TOKEN
  });
  console.log('✅ Событие отправлено');
} catch (error) {
  console.error('❌ Ошибка отправки:', error);
}

// Тест 3: Отправка события с разными параметрами
console.log('\n3. Отправка события с разными параметрами...');
try {
  instance.track('connection_test_detailed', {
    distinct_id: 'test_user_detailed',
    $user_id: 'test_user_detailed',
    $username: 'test_user',
    timestamp: new Date().toISOString(),
    test_type: 'connection',
    token_length: TOKEN.length,
    token_prefix: TOKEN.substring(0, 8)
  });
  console.log('✅ Детальное событие отправлено');
} catch (error) {
  console.error('❌ Ошибка отправки детального события:', error);
}

// Тест 4: Проверка с другим токеном (если есть)
console.log('\n4. Проверка токена...');
console.log('Текущий токен:', TOKEN);
console.log('Длина токена:', TOKEN.length);
console.log('Формат токена:', TOKEN.match(/^[a-f0-9]{32}$/) ? '✅ Valid' : '❌ Invalid');

// Тест 5: Создание нового экземпляра
console.log('\n5. Создание нового экземпляра...');
const instance2 = mixpanel.init(TOKEN, {
  host: 'api.mixpanel.com',
  debug: true
});

try {
  instance2.track('connection_test_instance2', {
    distinct_id: 'test_user_instance2',
    timestamp: new Date().toISOString(),
    instance: 'instance2'
  });
  console.log('✅ Событие от instance2 отправлено');
} catch (error) {
  console.error('❌ Ошибка instance2:', error);
}

console.log('\n📊 Проверьте в Mixpanel события:');
console.log('   - connection_test');
console.log('   - connection_test_detailed');
console.log('   - connection_test_instance2');

console.log('\n🔍 JQL запрос для проверки:');
console.log(`
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-05'
  })
  .filter(e => e.event && e.event.includes('connection_test'))
  .groupBy([], function(events) {
    return {
      total: events.length,
      events: events.map(e => ({
        event: e.event,
        distinct_id: e.distinct_id,
        timestamp: e.properties && e.properties.timestamp
      }))
    };
  });
}
`); 