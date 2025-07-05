import analytics from './src/analytics.js';

console.log('🧪 Финальный тест исправленной аналитики...');

// Очищаем консоль для чистого вывода
console.clear();

// Тест 1: Отправляем только валидные события
console.log('📊 Отправляем валидные события...');

analytics.track('final_test_1', { user_id: 1001, test: 'valid' });
analytics.track('final_test_2', { user_id: 1002, test: 'valid' });
analytics.trackButtonClick(1003, 'final_button');
analytics.trackPurchaseStart(1004, 'BTC', 0.001);
analytics.trackSessionStart(1005, 'final_user');

console.log('\n✅ Все валидные события отправлены!');
console.log('📋 Ожидаемые события в Mixpanel:');
console.log('   - final_test_1, final_test_2');
console.log('   - button_click, purchase_start, session_start');
console.log('   - user_properties_set, user_property_incremented');

console.log('\n🔍 Теперь запустите JQL запрос для проверки:');
console.log(`
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-05'
  })
  .filter(e => e.event && e.event !== 'undefined_event')
  .groupBy([], function(events) {
    return {
      total_valid: events.length,
      events: events.map(e => e.event),
      unique_users: [...new Set(events.map(e => e.distinct_id))].length
    };
  });
}
`); 