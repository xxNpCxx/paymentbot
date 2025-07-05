import mixpanel from 'mixpanel';

console.log('🔍 ФИНАЛЬНЫЙ ТЕСТ: Сравнение правильных и неправильных событий');

const TOKEN = 'ea204e6aa617a10143a66e805c84791c';
const instance = mixpanel.init(TOKEN);

// Тест 1: Правильное событие
console.log('\n✅ ТЕСТ 1: Правильное событие');
try {
  instance.track('correct_test_event', {
    distinct_id: 'test_user_123',
    test_id: 'final_test_1',
    message: 'Это правильное событие',
    timestamp: new Date().toISOString()
  });
  console.log('   ✅ Правильное событие отправлено');
} catch (error) {
  console.error('   ❌ Ошибка:', error);
}

// Тест 2: Событие с undefined названием (симулируем проблему)
console.log('\n❌ ТЕСТ 2: Событие с undefined названием');
try {
  const undefinedEventName = undefined;
  instance.track(undefinedEventName, {
    distinct_id: 'test_user_123',
    test_id: 'final_test_2',
    message: 'Это событие с undefined названием',
    timestamp: new Date().toISOString()
  });
  console.log('   ❌ Событие с undefined отправлено (это проблема!)');
} catch (error) {
  console.error('   ✅ Ошибка перехвачена:', error.message);
}

// Тест 3: Событие с пустым названием
console.log('\n❌ ТЕСТ 3: Событие с пустым названием');
try {
  instance.track('', {
    distinct_id: 'test_user_123',
    test_id: 'final_test_3',
    message: 'Это событие с пустым названием',
    timestamp: new Date().toISOString()
  });
  console.log('   ❌ Событие с пустым названием отправлено (это проблема!)');
} catch (error) {
  console.error('   ✅ Ошибка перехвачена:', error.message);
}

// Тест 4: Событие без параметров
console.log('\n❌ ТЕСТ 4: Событие без параметров');
try {
  instance.track();
  console.log('   ❌ Событие без параметров отправлено (это проблема!)');
} catch (error) {
  console.error('   ✅ Ошибка перехвачена:', error.message);
}

console.log('\n📊 РЕЗУЛЬТАТ:');
console.log('   - Правильные события должны прийти с названиями');
console.log('   - Неправильные события могут прийти как "undefined"');
console.log('   - В Mixpanel вы увидите разницу');

console.log('\n🔍 JQL запрос для проверки всех событий:');
console.log(`
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-05'
  })
  .filter(e => e.event && (
    e.event === 'correct_test_event' ||
    e.event === 'undefined' ||
    e.event === 'blocked_undefined_event'
  ))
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

console.log('\n💡 ВЫВОД:');
console.log('   Если в Mixpanel приходят события с названием "undefined",');
console.log('   значит где-то в коде есть вызов mixpanel.track() без параметров');
console.log('   или с undefined параметрами. Нужно найти и исправить эти места.'); 