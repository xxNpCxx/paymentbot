import mixpanel from 'mixpanel';

console.log('🔍 Альтернативная диагностика Mixpanel...');

const TOKEN = 'ea204e6aa617a10143a66e805c84791c';

// Тест 1: Простая инициализация
console.log('\n1. Тест инициализации...');
const instance1 = mixpanel.init(TOKEN);
console.log('Instance 1:', instance1 ? '✅ OK' : '❌ FAILED');

// Тест 2: Инициализация с опциями
console.log('\n2. Тест с опциями...');
const instance2 = mixpanel.init(TOKEN, {
  debug: true,
  host: 'api.mixpanel.com'
});
console.log('Instance 2:', instance2 ? '✅ OK' : '❌ FAILED');

// Тест 3: Отправка события с минимальными данными
console.log('\n3. Отправка минимального события...');
try {
  instance1.track('minimal_test', {
    distinct_id: 'test_123',
    time: Date.now()
  });
  console.log('✅ Минимальное событие отправлено');
} catch (error) {
  console.error('❌ Ошибка минимального события:', error);
}

// Тест 4: Отправка события с полными данными
console.log('\n4. Отправка полного события...');
try {
  instance1.track('full_test', {
    distinct_id: 'test_456',
    $user_id: 'test_456',
    $username: 'test_user',
    timestamp: new Date().toISOString(),
    test_type: 'full',
    properties_count: 6
  });
  console.log('✅ Полное событие отправлено');
} catch (error) {
  console.error('❌ Ошибка полного события:', error);
}

// Тест 5: Проверка с разными датами
console.log('\n5. Отправка событий с разными датами...');
const dates = [
  new Date().toISOString(),
  new Date(Date.now() - 24*60*60*1000).toISOString(), // вчера
  new Date(Date.now() + 24*60*60*1000).toISOString()  // завтра
];

dates.forEach((date, index) => {
  try {
    instance1.track(`date_test_${index}`, {
      distinct_id: `test_date_${index}`,
      timestamp: date,
      test_date: date
    });
    console.log(`✅ Событие с датой ${index} отправлено`);
  } catch (error) {
    console.error(`❌ Ошибка события с датой ${index}:`, error);
  }
});

console.log('\n📋 JQL запросы для проверки:');

console.log('\nЗапрос 1 - Все события за сегодня:');
console.log(`
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-05'
  })
  .groupBy([], function(events) {
    return {
      total: events.length,
      events: events.map(e => e.event)
    };
  });
}
`);

console.log('\nЗапрос 2 - Все события за последние 7 дней:');
console.log(`
function main() {
  return Events({
    from_date: '2025-06-28',
    to_date: '2025-07-05'
  })
  .groupBy([], function(events) {
    return {
      total: events.length,
      events: events.map(e => e.event)
    };
  });
}
`);

console.log('\nЗапрос 3 - Проверка конкретных событий:');
console.log(`
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-05'
  })
  .filter(e => e.event.includes('test'))
  .groupBy([], function(events) {
    return {
      total: events.length,
      test_events: events.map(e => ({
        event: e.event,
        distinct_id: e.distinct_id,
        timestamp: e.properties && e.properties.timestamp
      }))
    };
  });
}
`);

console.log('\n🔍 Что делать:');
console.log('1. Скопируйте любой из JQL запросов выше');
console.log('2. Вставьте в Query Builder в Mixpanel');
console.log('3. Запустите запрос');
console.log('4. Если все пустые - проблема с проектом/токеном');
console.log('5. Если есть данные - проблема с отображением в Insights'); 