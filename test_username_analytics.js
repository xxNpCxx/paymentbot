import analytics from './src/analytics.js';

console.log('🧪 Тестируем новые методы с username...');

// Тест 1: setUserPropertiesWithUsername
console.log('\n1️⃣ Тест setUserPropertiesWithUsername:');
try {
  const userId = 123456789;
  const username = 'test_user';
  
  analytics.setUserPropertiesWithUsername(userId, username, {
    test_property: 'test_value',
    user_type: 'premium',
    registration_date: new Date().toISOString()
  });
  console.log('✅ setUserPropertiesWithUsername выполнен');
} catch (error) {
  console.error('❌ Ошибка:', error);
}

// Тест 2: setUserPropertiesWithUsername без username
console.log('\n2️⃣ Тест setUserPropertiesWithUsername без username:');
try {
  const userId = 123456789;
  const username = null;
  
  analytics.setUserPropertiesWithUsername(userId, username, {
    test_property: 'test_value_no_username',
    user_type: 'basic'
  });
  console.log('✅ setUserPropertiesWithUsername без username выполнен');
} catch (error) {
  console.error('❌ Ошибка:', error);
}

// Тест 3: incrementUserPropertyWithUsername
console.log('\n3️⃣ Тест incrementUserPropertyWithUsername:');
try {
  const userId = 123456789;
  const username = 'test_user';
  
  analytics.incrementUserPropertyWithUsername(userId, username, 'purchase_count', 1);
  analytics.incrementUserPropertyWithUsername(userId, username, 'button_clicks', 5);
  console.log('✅ incrementUserPropertyWithUsername выполнен');
} catch (error) {
  console.error('❌ Ошибка:', error);
}

// Тест 4: incrementUserPropertyWithUsername без username
console.log('\n4️⃣ Тест incrementUserPropertyWithUsername без username:');
try {
  const userId = 123456789;
  const username = null;
  
  analytics.incrementUserPropertyWithUsername(userId, username, 'session_count', 1);
  console.log('✅ incrementUserPropertyWithUsername без username выполнен');
} catch (error) {
  console.error('❌ Ошибка:', error);
}

// Тест 5: Сравнение методов
console.log('\n5️⃣ Сравнение методов:');
try {
  const userId = 987654321;
  const username = 'comparison_user';
  
  // Метод с userId
  analytics.setUserProperties(userId, {
    method: 'user_id',
    test: true
  });
  
  // Метод с username
  analytics.setUserPropertiesWithUsername(userId, username, {
    method: 'username',
    test: true
  });
  
  console.log('✅ Сравнение методов выполнено');
} catch (error) {
  console.error('❌ Ошибка:', error);
}

console.log('\n📊 Проверьте в Mixpanel события:');
console.log('   - user_properties_set (с userId)');
console.log('   - user_properties_set_with_username (с username)');
console.log('   - user_property_incremented (с userId)');
console.log('   - user_property_incremented_with_username (с username)');

console.log('\n🔍 JQL запрос для проверки:');
console.log(`
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-05'
  })
  .filter(e => e.event && (
    e.event === 'user_properties_set' ||
    e.event === 'user_properties_set_with_username' ||
    e.event === 'user_property_incremented' ||
    e.event === 'user_property_incremented_with_username'
  ))
  .groupBy(['event'], function(events) {
    return {
      count: events.length,
      sample: events.slice(0, 2).map(e => ({
        event: e.event,
        distinct_id: e.distinct_id,
        properties: e.properties,
        time: e.time
      }))
    };
  });
}
`);

console.log('\n💡 Преимущества нового подхода:');
console.log('   ✅ Username как distinct_id для лучшей читаемости');
console.log('   ✅ Fallback на userId если username отсутствует');
console.log('   ✅ Отдельные события для отслеживания');
console.log('   ✅ Обратная совместимость с существующими методами'); 