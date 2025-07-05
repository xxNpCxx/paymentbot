import analytics from './src/analytics.js';

console.log('🧪 Тестирование исправленной аналитики...');

// Тест 1: Нормальные события
console.log('\n1. Тест нормальных событий:');
analytics.track('test_event_1', { user_id: 123, test: true });
analytics.track('test_event_2', { user_id: 456, test: true });

// Тест 2: События с undefined (должны стать unknown_event)
console.log('\n2. Тест событий с undefined:');
analytics.track(undefined, { user_id: 789, test: true });
analytics.track(null, { user_id: 101, test: true });
analytics.track('', { user_id: 202, test: true });

// Тест 3: События бота
console.log('\n3. Тест событий бота:');
analytics.trackButtonClick(111, 'test_button');
analytics.trackPurchaseStart(222, 'BTC', 0.001);
analytics.trackSessionStart(333, 'testuser');

// Тест 4: Свойства пользователя
console.log('\n4. Тест свойств пользователя:');
analytics.setUserProperties(444, {
  username: 'testuser4',
  platform: 'telegram'
});

analytics.incrementUserProperty(555, 'total_clicks', 1);

console.log('\n✅ Все тесты завершены!');
console.log('📊 Проверьте в Mixpanel события:');
console.log('   - test_event_1, test_event_2 (нормальные)');
console.log('   - unknown_event (fallback для undefined)');
console.log('   - button_click, purchase_start, session_start (события бота)');
console.log('   - user_properties_set, user_property_incremented (свойства)'); 