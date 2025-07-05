import mixpanel from 'mixpanel';

console.log('🚀 Тест с принудительной отправкой данных...');

const TOKEN = 'ea204e6aa617a10143a66e805c84791c';
const instance = mixpanel.init(TOKEN);

// Функция для отправки события с задержкой
async function sendEvent(eventName, properties) {
  return new Promise((resolve) => {
    instance.track(eventName, properties);
    console.log(`📤 Отправлено: ${eventName}`);
    
    // Ждем немного для обработки
    setTimeout(() => {
      resolve();
    }, 100);
  });
}

// Основной тест
async function runTest() {
  console.log('\n🧪 Отправляем события с задержкой...');
  
  // Событие 1
  await sendEvent('immediate_test_1', {
    distinct_id: 'test_user_immediate',
    test_id: 'immediate_1',
    message: 'Первое событие',
    timestamp: new Date().toISOString()
  });
  
  // Событие 2
  await sendEvent('immediate_test_2', {
    distinct_id: 'test_user_immediate',
    test_id: 'immediate_2',
    message: 'Второе событие',
    timestamp: new Date().toISOString()
  });
  
  // Событие 3
  await sendEvent('immediate_test_3', {
    distinct_id: 'test_user_immediate',
    test_id: 'immediate_3',
    message: 'Третье событие',
    timestamp: new Date().toISOString()
  });
  
  console.log('\n✅ Все события отправлены');
  console.log('\n⏳ Подождите 30 секунд и проверьте в Mixpanel...');
  
  // Ждем 30 секунд
  for (let i = 30; i > 0; i--) {
    process.stdout.write(`\r⏳ Ожидание: ${i} сек...`);
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  
  console.log('\n\n🔍 Проверьте в Mixpanel события:');
  console.log('   - immediate_test_1');
  console.log('   - immediate_test_2');
  console.log('   - immediate_test_3');
  
  console.log('\n📋 JQL запрос:');
  console.log(`
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-05'
  })
  .filter(e => e.event && e.event.startsWith('immediate_test'))
  .groupBy(['event'], function(events) {
    return {
      count: events.length,
      sample: events.slice(0, 2).map(e => ({
        event: e.event,
        distinct_id: e.distinct_id,
        properties: e.properties,
        time: e.time
      }))
    };
  });
}
  `);
}

// Запускаем тест
runTest().catch(console.error); 