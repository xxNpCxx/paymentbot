import mixpanel from 'mixpanel';

console.log('🚀 Тест отправки данных на сервер Mixpanel...');

const TOKEN = 'ea204e6aa617a10143a66e805c84791c';
const instance = mixpanel.init(TOKEN);

// Уникальный ID для этого теста
const testId = Date.now();
const timestamp = new Date().toISOString();

console.log(`📊 Отправляем тестовые события с ID: ${testId}`);

// Событие 1: Простое событие
try {
  console.log('🔍 Отправляем событие 1...');
  instance.track('live_test_simple', {
    distinct_id: `test_user_${testId}`,
    test_id: testId,
    timestamp: timestamp,
    message: 'Простое тестовое событие'
  });
  console.log('✅ Событие 1 отправлено: live_test_simple');
} catch (error) {
  console.error('❌ Ошибка события 1:', error);
}

// Проверим, не вызывается ли track без параметров где-то в коде
console.log('\n🔍 Проверяем, нет ли вызовов track() без параметров...');

// Событие 2: Событие с пользователем
try {
  instance.track('live_test_user', {
    distinct_id: `test_user_${testId}`,
    $user_id: `test_user_${testId}`,
    $username: 'test_user',
    test_id: testId,
    timestamp: timestamp,
    message: 'Событие с пользователем'
  });
  console.log('✅ Событие 2 отправлено: live_test_user');
} catch (error) {
  console.error('❌ Ошибка события 2:', error);
}

// Событие 3: Событие бота
try {
  instance.track('live_test_bot', {
    distinct_id: `test_user_${testId}`,
    user_id: `test_user_${testId}`,
    username: 'test_user',
    button_name: 'test_button',
    button_type: 'test',
    timestamp: timestamp,
    platform: 'telegram',
    test_id: testId,
    message: 'Событие бота'
  });
  console.log('✅ Событие 3 отправлено: live_test_bot');
} catch (error) {
  console.error('❌ Ошибка события 3:', error);
}

console.log('\n📋 JQL запрос для проверки:');
console.log(`
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-05'
  })
  .filter(e => e.properties && e.properties.test_id === ${testId})
  .groupBy([], function(events) {
    return {
      total_events: events.length,
      events: events.map(e => ({
        event: e.event,
        distinct_id: e.distinct_id,
        test_id: e.properties && e.properties.test_id,
        message: e.properties && e.properties.message
      })),
      has_live_test_simple: events.some(e => e.event === 'live_test_simple'),
      has_live_test_user: events.some(e => e.event === 'live_test_user'),
      has_live_test_bot: events.some(e => e.event === 'live_test_bot')
    };
  });
}
`);

console.log('\n🔍 Что проверить:');
console.log('1. Скопируйте JQL запрос выше');
console.log('2. Вставьте в Query Builder в Mixpanel');
console.log('3. Запустите запрос');
console.log('4. Должен показать 3 события с test_id:', testId);
console.log('5. Если результат пустой - проблема с подключением к серверу'); 