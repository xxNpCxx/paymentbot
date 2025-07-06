import Analytics from './src/analytics.js';

// Создаем экземпляр аналитики
const analytics = new Analytics();

async function testMixpanelConnection() {
  console.log('🔍 Тестирование подключения к Mixpanel...');
  
  try {
    // Тест 1: Простое событие
    console.log('\n📊 Тест 1: Отправка простого события...');
    analytics.track('test_connection', {
      test_type: 'connection_test',
      timestamp: new Date().toISOString(),
      test_id: `connection_${Date.now()}`
    });
    
    // Тест 2: Событие с username
    console.log('📊 Тест 2: Отправка события с username...');
    analytics.track('test_username', {
      username: 'test_user',
      test_type: 'username_test',
      timestamp: new Date().toISOString(),
      test_id: `username_${Date.now()}`
    });
    
    // Тест 3: Установка свойств пользователя
    console.log('📊 Тест 3: Установка свойств пользователя...');
    analytics.setUserPropertiesWithUsername(12345, 'test_user', {
      username: 'test_user',
      test_user: true,
      connection_test: true,
      timestamp: new Date().toISOString()
    });
    
    // Тест 4: Событие покупки
    console.log('📊 Тест 4: Отправка события покупки...');
    analytics.track('purchase_step', {
      user_id: 12345,
      step: 'test_step',
      username: 'test_user',
      test_event: true,
      test_id: `purchase_${Date.now()}`
    });
    
    console.log('\n✅ Все тестовые события отправлены!');
    console.log('⏳ Подождите 1-2 минуты и проверьте Mixpanel');
    console.log('📋 Используйте JQL-запрос debug_any_events.jql для проверки');
    
  } catch (error) {
    console.error('❌ Ошибка при отправке событий:', error);
  }
}

// Запускаем тест
testMixpanelConnection(); 