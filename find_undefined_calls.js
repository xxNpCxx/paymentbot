import mixpanel from 'mixpanel';

console.log('🔍 Поиск вызовов track() без параметров...');

const TOKEN = 'ea204e6aa617a10143a66e805c84791c';

// Создаем защищенный экземпляр с мониторингом
const instance = mixpanel.init(TOKEN);
const originalTrack = instance.track;

// Перехватываем все вызовы
instance.track = function(eventName, properties) {
  console.log(`🚨 ВЫЗОВ mixpanel.track:`);
  console.log(`   - eventName: "${eventName}" (тип: ${typeof eventName})`);
  console.log(`   - properties:`, properties);
  console.log(`   - stack:`, new Error().stack);
  console.log('---');
  
  // Если eventName undefined, логируем и отправляем событие с информацией
  if (!eventName || eventName === 'undefined' || eventName === 'null' || eventName === '') {
    console.log('🔄 Обнаружен undefined eventName, отправляем событие с информацией об ошибке');
    
    const errorEvent = {
      event: 'undefined_call_detected',
      properties: {
        original_event: eventName,
        original_properties: properties,
        detected_at: new Date().toISOString(),
        stack_trace: new Error().stack,
        reason: 'undefined_event_name'
      }
    };
    
    return originalTrack.call(this, errorEvent.event, errorEvent.properties);
  }
  
  // Нормальный вызов
  return originalTrack.call(this, eventName, properties);
};

console.log('✅ Мониторинг установлен');

// Тест 1: Попытка вызвать track() без параметров
console.log('\n🧪 Тест 1: Вызов track() без параметров');
try {
  instance.track();
} catch (error) {
  console.log('Ошибка:', error.message);
}

// Тест 2: Попытка вызвать track() с undefined
console.log('\n🧪 Тест 2: Вызов track() с undefined');
try {
  instance.track(undefined);
} catch (error) {
  console.log('Ошибка:', error.message);
}

// Тест 3: Нормальный вызов
console.log('\n🧪 Тест 3: Нормальный вызов');
try {
  instance.track('normal_test_call', { test: true, timestamp: new Date().toISOString() });
} catch (error) {
  console.log('Ошибка:', error.message);
}

console.log('\n📊 Проверьте в Mixpanel события:');
console.log('   - undefined_call_detected (обнаруженные undefined вызовы)');
console.log('   - normal_test_call (нормальный вызов)');

console.log('\n🔍 JQL запрос для проверки:');
console.log(`
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-05'
  })
  .filter(e => e.event && (e.event === 'undefined_call_detected' || e.event === 'normal_test_call'))
  .groupBy(['event'], function(events) {
    return {
      count: events.length,
      sample: events.slice(0, 2).map(e => ({
        event: e.event,
        distinct_id: e.distinct_id,
        properties: e.properties
      }))
    };
  });
}
`); 