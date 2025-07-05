import analytics from './src/analytics.js';

// Тест исправления distinct_id (версия 2)
console.log('🧪 Тестирование исправления distinct_id (версия 2)...\n');

// Тест 1: Событие с user_id = 0
console.log('📝 Тест 1: Событие с user_id = 0');
analytics.track('test_user_id_zero', {
  user_id: 0,
  username: 'test_user_zero',
  test_type: 'user_id_zero'
});

// Тест 2: Событие с user_id = null
console.log('\n📝 Тест 2: Событие с user_id = null');
analytics.track('test_user_id_null', {
  user_id: null,
  username: 'test_user_null',
  test_type: 'user_id_null'
});

// Тест 3: Событие с user_id = undefined
console.log('\n📝 Тест 3: Событие с user_id = undefined');
analytics.track('test_user_id_undefined', {
  user_id: undefined,
  username: 'test_user_undefined',
  test_type: 'user_id_undefined'
});

// Тест 4: Событие без user_id
console.log('\n📝 Тест 4: Событие без user_id');
analytics.track('test_no_user_id', {
  username: 'test_no_user_id',
  test_type: 'no_user_id'
});

// Тест 5: Событие с user_id = false
console.log('\n📝 Тест 5: Событие с user_id = false');
analytics.track('test_user_id_false', {
  user_id: false,
  username: 'test_user_false',
  test_type: 'user_id_false'
});

// Тест 6: Событие с user_id = -1
console.log('\n📝 Тест 6: Событие с user_id = -1');
analytics.track('test_user_id_negative', {
  user_id: -1,
  username: 'test_user_negative',
  test_type: 'user_id_negative'
});

// Тест 7: Событие с user_id = "string"
console.log('\n📝 Тест 7: Событие с user_id = "string"');
analytics.track('test_user_id_string', {
  user_id: "123456",
  username: 'test_user_string',
  test_type: 'user_id_string'
});

// Тест 8: Событие с user_id = 123456789
console.log('\n📝 Тест 8: Событие с user_id = 123456789');
analytics.track('test_user_id_normal', {
  user_id: 123456789,
  username: 'test_user_normal',
  test_type: 'user_id_normal'
});

console.log('\n✅ Тесты отправлены! Проверьте Mixpanel Live View для результатов.');
console.log('🔍 Ожидаемые результаты:');
console.log('   - Тест 1: distinct_id = "0"');
console.log('   - Тест 2: distinct_id = "null"');
console.log('   - Тест 3: distinct_id = "undefined"');
console.log('   - Тест 4: distinct_id = undefined или пустой');
console.log('   - Тест 5: distinct_id = "false"');
console.log('   - Тест 6: distinct_id = "-1"');
console.log('   - Тест 7: distinct_id = "123456"');
console.log('   - Тест 8: distinct_id = "123456789"'); 