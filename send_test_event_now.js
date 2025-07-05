import mixpanel from 'mixpanel';

console.log('🚀 Отправляем тестовое событие прямо сейчас...');

const TOKEN = 'ea204e6aa617a10143a66e805c84791c';
const instance = mixpanel.init(TOKEN);

// Отправляем событие с уникальным ID
const uniqueId = Date.now();
const testEvent = {
  event: 'test_event_now',
  properties: {
    test_id: uniqueId,
    timestamp: new Date().toISOString(),
    message: 'Это тестовое событие отправлено прямо сейчас',
    user_id: 999999,
    username: 'test_user',
    platform: 'telegram',
    token: TOKEN
  }
};

console.log('Отправляем событие:', testEvent);

try {
  instance.track('test_event_now', testEvent.properties);
  console.log('✅ Событие отправлено!');
  console.log('📊 Проверьте в Mixpanel события с названием "test_event_now"');
  console.log('🔍 ID события:', uniqueId);
  console.log('⏰ Время отправки:', new Date().toISOString());
} catch (error) {
  console.error('❌ Ошибка отправки:', error);
}

// Отправляем еще одно событие через 5 секунд
setTimeout(() => {
  console.log('\n🔄 Отправляем второе событие через 5 секунд...');
  try {
    instance.track('test_event_delayed', {
      test_id: Date.now(),
      timestamp: new Date().toISOString(),
      message: 'Второе тестовое событие',
      user_id: 999999,
      username: 'test_user',
      platform: 'telegram'
    });
    console.log('✅ Второе событие отправлено!');
  } catch (error) {
    console.error('❌ Ошибка отправки второго события:', error);
  }
}, 5000); 