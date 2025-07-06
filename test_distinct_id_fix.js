import analytics from './src/analytics.js';

console.log('🧪 Тестируем исправление distinct_id...\n');

// Тест 1: Нормальный user_id
console.log('📋 Тест 1: Нормальный user_id (123456)');
analytics.track('test_normal_user', { user_id: 123456, test: true });

// Тест 2: user_id = 0
console.log('\n📋 Тест 2: user_id = 0');
analytics.track('test_user_id_zero', { user_id: 0, test: true });

// Тест 3: user_id = false
console.log('\n📋 Тест 3: user_id = false');
analytics.track('test_user_id_false', { user_id: false, test: true });

// Тест 4: user_id = null
console.log('\n📋 Тест 4: user_id = null');
analytics.track('test_user_id_null', { user_id: null, test: true });

// Тест 5: user_id = undefined
console.log('\n📋 Тест 5: user_id = undefined');
analytics.track('test_user_id_undefined', { user_id: undefined, test: true });

// Тест 6: user_id = пустая строка
console.log('\n📋 Тест 6: user_id = ""');
analytics.track('test_user_id_empty', { user_id: '', test: true });

// Тест 7: Без user_id
console.log('\n📋 Тест 7: Без user_id');
analytics.track('test_no_user_id', { test: true });

// Тест 8: Через методы аналитики
console.log('\n📋 Тест 8: Через методы аналитики');
analytics.trackSessionStart(123456, 'testuser');
analytics.trackButtonClick(123456, 'test_button');
analytics.trackPurchaseStart(123456, 'BTC', 0.001);

console.log('\n✅ Тесты завершены. Проверьте логи выше.'); 