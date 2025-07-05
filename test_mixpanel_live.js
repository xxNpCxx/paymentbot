import analytics from './src/analytics.js';

console.log('🚀 Отправляем тестовые события в Mixpanel...');

// Генерируем уникальный ID для теста
const testId = `test_${Date.now()}`;
const timestamp = new Date().toISOString();

console.log(`📋 Test ID: ${testId}`);
console.log(`⏰ Timestamp: ${timestamp}`);

// Тест 1: События с username
console.log('\n1️⃣ Тестируем события с username:');
try {
  const userId = 123456789;
  const username = 'test_user_live';
  
  // Устанавливаем свойства пользователя с username
  analytics.setUserPropertiesWithUsername(userId, username, {
    test_id: testId,
    test_type: 'username_method',
    timestamp: timestamp,
    user_type: 'premium',
    registration_date: timestamp
  });
  
  // Увеличиваем счетчики с username
  analytics.incrementUserPropertyWithUsername(userId, username, 'test_count', 1);
  analytics.incrementUserPropertyWithUsername(userId, username, 'button_clicks', 3);
  
  console.log('✅ События с username отправлены');
} catch (error) {
  console.error('❌ Ошибка событий с username:', error);
}

// Тест 2: События с userId
console.log('\n2️⃣ Тестируем события с userId:');
try {
  const userId = 987654321;
  
  // Устанавливаем свойства пользователя с userId
  analytics.setUserProperties(userId, {
    test_id: testId,
    test_type: 'userid_method',
    timestamp: timestamp,
    user_type: 'basic'
  });
  
  // Увеличиваем счетчики с userId
  analytics.incrementUserProperty(userId, 'test_count', 1);
  analytics.incrementUserProperty(userId, 'session_count', 1);
  
  console.log('✅ События с userId отправлены');
} catch (error) {
  console.error('❌ Ошибка событий с userId:', error);
}

// Тест 3: Основные события бота
console.log('\n3️⃣ Тестируем основные события бота:');
try {
  const userId = 555666777;
  const username = 'bot_test_user';
  
  // Симулируем действия пользователя
  analytics.trackSessionStart(userId, username);
  analytics.trackButtonClickWithDetails(userId, username, 'buy_btc', {
    test_id: testId,
    currency: 'BTC',
    action_type: 'test_purchase'
  });
  analytics.trackPurchaseStep(userId, 'test_step', 'BTC', {
    test_id: testId,
    amount: 0.001,
    totalRub: 50000
  });
  
  console.log('✅ Основные события бота отправлены');
} catch (error) {
  console.error('❌ Ошибка основных событий:', error);
}

console.log('\n⏳ Ждем 10 секунд для обработки...');
setTimeout(() => {
  console.log('\n📊 Проверьте в Mixpanel события:');
  console.log('   - user_properties_set_with_username');
  console.log('   - user_property_incremented_with_username');
  console.log('   - user_properties_set');
  console.log('   - user_property_incremented');
  console.log('   - session_start');
  console.log('   - button_click');
  console.log('   - purchase_step');
  
  console.log('\n🔍 JQL запросы для проверки:');
  console.log('\n1. Все события за сегодня:');
  console.log(`
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-06'
  })
  .filter(e => e.properties?.test_id === '${testId}')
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
  `);
  
  console.log('\n2. События с username:');
  console.log(`
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-06'
  })
  .filter(e => e.event && e.event.includes('with_username'))
  .groupBy(['event'], function(events) {
    return {
      count: events.length,
      distinct_users: events.map(e => e.distinct_id).unique().length
    };
  });
}
  `);
  
  console.log('\n3. Сравнение distinct_id:');
  console.log(`
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-06'
  })
  .filter(e => e.properties?.test_id === '${testId}')
  .map(e => ({
    event: e.event,
    distinct_id: e.distinct_id,
    user_id: e.properties?.user_id,
    username: e.properties?.username,
    test_type: e.properties?.test_type
  }));
}
  `);
  
  console.log('\n💡 Инструкции:');
  console.log('1. Откройте Mixpanel');
  console.log('2. Перейдите в раздел "Query"');
  console.log('3. Вставьте один из JQL запросов выше');
  console.log('4. Нажмите "Run"');
  console.log('5. Проверьте результаты');
  
}, 10000); 