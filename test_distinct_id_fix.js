import analytics from './src/analytics.js';

// Тест исправления distinct_id
console.log('🧪 Тестирование исправления distinct_id...\n');

// Тест 1: Событие с user_id
console.log('📝 Тест 1: Событие с user_id');
analytics.track('test_distinct_id_fix', {
  user_id: 123456789,
  username: 'test_user_fix',
  test_type: 'distinct_id_fix'
});

// Тест 2: Событие с username как distinct_id
console.log('\n📝 Тест 2: Событие с username как distinct_id');
analytics.trackUserEventWithDetails('test_username_distinct', 987654321, 'test_username_fix', {
  test_type: 'username_distinct_id'
});

// Тест 3: Событие без user_id
console.log('\n📝 Тест 3: Событие без user_id');
analytics.track('test_no_user_id', {
  test_type: 'no_user_id'
});

// Тест 4: Событие с нулевым user_id
console.log('\n📝 Тест 4: Событие с нулевым user_id');
analytics.track('test_zero_user_id', {
  user_id: 0,
  test_type: 'zero_user_id'
});

// Тест 5: Событие с отрицательным user_id
console.log('\n📝 Тест 5: Событие с отрицательным user_id');
analytics.track('test_negative_user_id', {
  user_id: -123,
  test_type: 'negative_user_id'
});

console.log('\n✅ Тесты отправлены! Проверьте Mixpanel Live View для результатов.');
console.log('🔍 Ожидаемые результаты:');
console.log('   - Тест 1: distinct_id = "123456789"');
console.log('   - Тест 2: distinct_id = "test_username_fix"');
console.log('   - Тест 3: distinct_id = undefined или пустой');
console.log('   - Тест 4: distinct_id = "0"');
console.log('   - Тест 5: distinct_id = "-123"'); 