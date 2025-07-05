import mixpanel from 'mixpanel';

console.log('🔍 Поиск источника undefined событий...');

const TOKEN = 'ea204e6aa617a10143a66e805c84791c';

// Перехватываем все вызовы mixpanel.track
const originalMixpanel = mixpanel.init(TOKEN);
const originalTrack = originalMixpanel.track;

// Создаем прокси для отслеживания всех вызовов
originalMixpanel.track = function(eventName, properties) {
  console.log(`🚨 ВЫЗОВ mixpanel.track:`);
  console.log(`   - eventName: "${eventName}" (тип: ${typeof eventName})`);
  console.log(`   - properties:`, properties);
  console.log(`   - stack trace:`, new Error().stack);
  console.log('---');
  
  // Если eventName undefined, используем fallback
  if (!eventName || eventName === 'undefined' || eventName === 'null' || eventName === '') {
    console.log('🔄 Исправляем undefined eventName на "traced_undefined_event"');
    eventName = 'traced_undefined_event';
  }
  
  // Вызываем оригинальный метод
  return originalTrack.call(this, eventName, properties);
};

console.log('✅ Мониторинг установлен');
console.log('📊 Теперь все вызовы mixpanel.track будут отслеживаться');

// Тест 1: Вызов без параметров
console.log('\n🧪 Тест 1: Вызов без параметров');
try {
  originalMixpanel.track();
} catch (error) {
  console.log('Ошибка:', error.message);
}

// Тест 2: Вызов с undefined
console.log('\n🧪 Тест 2: Вызов с undefined');
try {
  originalMixpanel.track(undefined);
} catch (error) {
  console.log('Ошибка:', error.message);
}

// Тест 3: Вызов с null
console.log('\n🧪 Тест 3: Вызов с null');
try {
  originalMixpanel.track(null);
} catch (error) {
  console.log('Ошибка:', error.message);
}

// Тест 4: Вызов с пустой строкой
console.log('\n🧪 Тест 4: Вызов с пустой строкой');
try {
  originalMixpanel.track('');
} catch (error) {
  console.log('Ошибка:', error.message);
}

// Тест 5: Нормальный вызов
console.log('\n🧪 Тест 5: Нормальный вызов');
try {
  originalMixpanel.track('test_normal_call', { test: true });
} catch (error) {
  console.log('Ошибка:', error.message);
}

console.log('\n📊 Проверьте в Mixpanel события:');
console.log('   - traced_undefined_event (исправленные undefined)');
console.log('   - test_normal_call (нормальный вызов)');

console.log('\n🔍 JQL запрос для проверки:');
console.log(`
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-05'
  })
  .filter(e => e.event && e.event.includes('traced_undefined_event'))
  .groupBy([], function(events) {
    return {
      total: events.length,
      events: events.map(e => ({
        event: e.event,
        distinct_id: e.distinct_id,
        properties: e.properties
      }))
    };
  });
}
`); 