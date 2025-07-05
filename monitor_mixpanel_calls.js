import mixpanel from 'mixpanel';

console.log('🔍 Мониторинг всех вызовов mixpanel.track...');

const TOKEN = 'ea204e6aa617a10143a66e805c84791c';

// Перехватываем все вызовы mixpanel.track
const originalMixpanel = mixpanel.init(TOKEN);
const originalTrack = originalMixpanel.track;

// Создаем прокси для отслеживания всех вызовов
originalMixpanel.track = function(eventName, properties) {
  console.log(`🚨 ПРЯМОЙ ВЫЗОВ mixpanel.track:`);
  console.log(`   - eventName: "${eventName}" (тип: ${typeof eventName})`);
  console.log(`   - properties:`, properties);
  console.log(`   - stack trace:`, new Error().stack);
  console.log('---');
  
  // Если eventName undefined, используем fallback
  if (!eventName || eventName === 'undefined' || eventName === 'null' || eventName === '') {
    console.log('🔄 Исправляем undefined eventName на "monitored_undefined_event"');
    eventName = 'monitored_undefined_event';
  }
  
  // Вызываем оригинальный метод
  return originalTrack.call(this, eventName, properties);
};

console.log('✅ Мониторинг установлен');
console.log('📊 Теперь все вызовы mixpanel.track будут отслеживаться');
console.log('🔄 Запустите ваш бот или тесты, чтобы увидеть откуда приходят undefined события');

// Отправляем тестовое событие для проверки мониторинга
setTimeout(() => {
  console.log('\n🧪 Отправляем тестовое событие для проверки мониторинга...');
  originalMixpanel.track('test_monitoring', { test: true });
}, 2000); 