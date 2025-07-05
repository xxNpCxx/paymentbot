import mixpanel from 'mixpanel';
import analytics from './src/analytics.js';

console.log('🧪 Тестирование Mixpanel...');

// Тест 1: Проверка инициализации
console.log('1. Проверка инициализации Mixpanel...');
const testInstance = mixpanel.init('ea204e6aa617a10143a66e805c84791c');
console.log('Mixpanel instance:', testInstance);

// Тест 2: Прямая отправка события
console.log('\n2. Прямая отправка события...');
try {
  testInstance.track('test_event', {
    test_property: 'test_value',
    user_id: 123456,
    timestamp: new Date().toISOString()
  });
  console.log('✅ Прямая отправка успешна');
} catch (error) {
  console.error('❌ Ошибка прямой отправки:', error);
}

// Тест 3: Отправка через наш класс
console.log('\n3. Отправка через наш класс Analytics...');
try {
  analytics.track('test_analytics_event', {
    test_property: 'test_value',
    user_id: 123456,
    timestamp: new Date().toISOString()
  });
  console.log('✅ Отправка через Analytics успешна');
} catch (error) {
  console.error('❌ Ошибка отправки через Analytics:', error);
}

// Тест 4: Тест конкретных методов
console.log('\n4. Тест конкретных методов...');
try {
  analytics.trackButtonClick(123456, 'test_button');
  analytics.trackPurchaseStart(123456, 'BTC', 0.001);
  analytics.trackSessionStart(123456, 'testuser');
  console.log('✅ Все методы работают');
} catch (error) {
  console.error('❌ Ошибка в методах:', error);
}

console.log('\n🏁 Тестирование завершено'); 