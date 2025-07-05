import mixpanel from 'mixpanel';

console.log('🔧 Финальное решение для блокировки undefined событий...');

const TOKEN = 'ea204e6aa617a10143a66e805c84791c';

// Создаем защищенный экземпляр Mixpanel
const protectedMixpanel = mixpanel.init(TOKEN);

// Полностью переопределяем метод track
const originalTrack = protectedMixpanel.track;
protectedMixpanel.track = function(eventName, properties) {
  // Проверяем все возможные случаи undefined
  if (!eventName || 
      eventName === 'undefined' || 
      eventName === 'null' || 
      eventName === '' ||
      typeof eventName !== 'string') {
    
    console.error('🚨 БЛОКИРОВАН ВЫЗОВ mixpanel.track:');
    console.error('   - eventName:', eventName);
    console.error('   - properties:', properties);
    console.error('   - stack:', new Error().stack);
    console.error('   - Время:', new Date().toISOString());
    
    // Вместо отправки undefined события, отправляем событие с информацией об ошибке
    const errorEvent = {
      event: 'blocked_undefined_event',
      properties: {
        original_event: eventName,
        original_properties: properties,
        blocked_at: new Date().toISOString(),
        reason: 'undefined_event_name',
        stack_trace: new Error().stack
      }
    };
    
    return originalTrack.call(this, errorEvent.event, errorEvent.properties);
  }
  
  // Если все нормально, отправляем событие
  return originalTrack.call(this, eventName, properties);
};

console.log('✅ Защита установлена');

// Тестируем защиту
console.log('\n🧪 Тестируем защиту...');

// Тест 1: Попытка отправить undefined
console.log('\n1. Попытка отправить undefined:');
protectedMixpanel.track(undefined, { test: true });

// Тест 2: Попытка отправить null
console.log('\n2. Попытка отправить null:');
protectedMixpanel.track(null, { test: true });

// Тест 3: Попытка отправить пустую строку
console.log('\n3. Попытка отправить пустую строку:');
protectedMixpanel.track('', { test: true });

// Тест 4: Нормальный вызов
console.log('\n4. Нормальный вызов:');
protectedMixpanel.track('final_solution_test', { 
  user_id: 999999, 
  test: true,
  timestamp: new Date().toISOString()
});

console.log('\n📊 Проверьте в Mixpanel события:');
console.log('   - blocked_undefined_event (заблокированные undefined)');
console.log('   - final_solution_test (нормальный вызов)');

console.log('\n🔍 JQL запрос для проверки:');
console.log(`
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-05'
  })
  .filter(e => e.event && (e.event === 'blocked_undefined_event' || e.event === 'final_solution_test'))
  .groupBy(['event'], function(events) {
    return {
      count: events.length,
      sample: events.slice(0, 3).map(e => ({
        event: e.event,
        distinct_id: e.distinct_id,
        properties: e.properties
      }))
    };
  });
}
`); 