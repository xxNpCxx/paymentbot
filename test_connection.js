import mixpanel from 'mixpanel';

console.log('🔍 Тестируем подключение к Mixpanel...');

const TOKEN = 'ea204e6aa617a10143a66e805c84791c';
console.log('📋 Токен:', TOKEN);

// Инициализируем Mixpanel
const instance = mixpanel.init(TOKEN);

console.log('📊 Экземпляр Mixpanel:', typeof instance);
console.log('📊 Метод track:', typeof instance.track);

// Тест 1: Простое событие
console.log('\n🧪 Тест 1: Отправляем простое событие');
try {
  instance.track('connection_test', {
    distinct_id: 'test_user_connection',
    test_id: 'connection_test_1',
    message: 'Тест подключения к Mixpanel',
    timestamp: new Date().toISOString(),
    token_length: TOKEN.length
  });
  console.log('✅ Событие отправлено');
} catch (error) {
  console.error('❌ Ошибка отправки:', error);
}

// Тест 2: Событие с принудительной отправкой
console.log('\n🧪 Тест 2: Принудительная отправка');
try {
  // Отправляем несколько событий для гарантии
  for (let i = 1; i <= 3; i++) {
    instance.track(`connection_test_${i}`, {
      distinct_id: `test_user_${i}`,
      test_id: `connection_test_${i}`,
      message: `Тест подключения ${i}`,
      timestamp: new Date().toISOString(),
      sequence: i
    });
    console.log(`✅ Событие ${i} отправлено`);
  }
} catch (error) {
  console.error('❌ Ошибка отправки:', error);
}

// Тест 3: Проверяем, есть ли метод flush
console.log('\n🧪 Тест 3: Проверяем метод flush');
if (typeof instance.flush === 'function') {
  console.log('✅ Метод flush найден, вызываем...');
  try {
    instance.flush();
    console.log('✅ Flush выполнен');
  } catch (error) {
    console.error('❌ Ошибка flush:', error);
  }
} else {
  console.log('⚠️ Метод flush не найден');
}

console.log('\n📊 Проверьте в Mixpanel события:');
console.log('   - connection_test');
console.log('   - connection_test_1');
console.log('   - connection_test_2');
console.log('   - connection_test_3');

console.log('\n🔍 JQL запрос для проверки:');
console.log(`
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-05'
  })
  .filter(e => e.event && e.event.startsWith('connection_test'))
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

console.log('\n💡 Если события не приходят:');
console.log('   1. Проверьте правильность токена');
console.log('   2. Проверьте правильность проекта в Mixpanel');
console.log('   3. Проверьте настройки проекта (Data Settings)');
console.log('   4. Попробуйте создать новый проект'); 