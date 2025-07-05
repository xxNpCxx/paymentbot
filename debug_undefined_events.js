import analytics from './src/analytics.js';

console.log('🔍 Диагностика событий с undefined...');

// Тест 1: Вызов с undefined
console.log('\n1. Тест вызова с undefined:');
try {
  analytics.track(undefined, { test: true });
} catch (error) {
  console.error('Ошибка:', error);
}

// Тест 2: Вызов с null
console.log('\n2. Тест вызова с null:');
try {
  analytics.track(null, { test: true });
} catch (error) {
  console.error('Ошибка:', error);
}

// Тест 3: Вызов с пустой строкой
console.log('\n3. Тест вызова с пустой строкой:');
try {
  analytics.track('', { test: true });
} catch (error) {
  console.error('Ошибка:', error);
}

// Тест 4: Вызов без параметров
console.log('\n4. Тест вызова без параметров:');
try {
  analytics.track();
} catch (error) {
  console.error('Ошибка:', error);
}

// Тест 5: Вызов с переменной, которая может быть undefined
console.log('\n5. Тест с переменной:');
let eventName;
try {
  analytics.track(eventName, { test: true });
} catch (error) {
  console.error('Ошибка:', error);
}

// Тест 6: Проверим, что происходит при вызове с undefined
console.log('\n6. Проверяем поведение при undefined:');
const originalTrack = analytics.track.bind(analytics);
analytics.track = function(eventName, properties = {}) {
  console.log(`🔍 Вызов track с eventName: "${eventName}" (тип: ${typeof eventName})`);
  
  if (!eventName || eventName === 'undefined') {
    console.error('❌ Ошибка: eventName is undefined or empty');
    // Вместо return, отправляем событие с fallback названием
    eventName = 'undefined_event_fallback';
  }
  
  const eventProperties = { ...properties };
  if (properties.user_id) {
    eventProperties.distinct_id = properties.user_id;
    eventProperties.$user_id = properties.user_id;
  }
  
  analytics.mixpanel.track(eventName, eventProperties);
  console.log(`✅ Analytics отправлено: ${eventName} с distinct_id: ${eventProperties.distinct_id || 'нет'}`);
};

// Тестируем с undefined
analytics.track(undefined, { test: true, user_id: 999 });

console.log('\n📊 Тест завершен. Проверьте, отправилось ли событие "undefined_event_fallback"'); 