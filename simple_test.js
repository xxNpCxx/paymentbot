import mixpanel from 'mixpanel';

// Инициализация с токеном
const token = 'ea204e6aa617a10143a66e805c84791c';
const mp = mixpanel.init(token);

console.log('🚀 Отправка тестовых событий в Mixpanel...');

// Тест 1: Простое событие
mp.track('test_simple', {
  distinct_id: 'test_user_123',
  message: 'Простое тестовое событие',
  timestamp: new Date().toISOString()
});

// Тест 2: Событие с дополнительными свойствами
mp.track('test_detailed', {
  distinct_id: 'test_user_456',
  username: 'test_user',
  user_id: 123456,
  test_type: 'detailed',
  timestamp: new Date().toISOString()
});

// Тест 3: Событие покупки
mp.track('purchase_step', {
  distinct_id: 'test_user_789',
  step: 'test_step',
  username: 'test_user',
  user_id: 789,
  test_event: true,
  timestamp: new Date().toISOString()
});

console.log('✅ Тестовые события отправлены!');
console.log('📋 Проверьте Mixpanel через 1-2 минуты'); 