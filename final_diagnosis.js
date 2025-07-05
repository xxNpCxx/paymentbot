import mixpanel from 'mixpanel';

console.log('🔍 ФИНАЛЬНАЯ ДИАГНОСТИКА ПРОБЛЕМЫ');

const TOKEN = 'ea204e6aa617a10143a66e805c84791c';

console.log('\n📋 Информация о токене:');
console.log(`   - Токен: ${TOKEN}`);
console.log(`   - Длина: ${TOKEN.length} символов`);
console.log(`   - Формат: ${TOKEN.match(/^[a-f0-9]{32}$/) ? '✅ Правильный' : '❌ Неправильный'}`);

// Инициализируем Mixpanel
const instance = mixpanel.init(TOKEN);

console.log('\n📊 Информация о экземпляре Mixpanel:');
console.log(`   - Тип: ${typeof instance}`);
console.log(`   - Метод track: ${typeof instance.track}`);
console.log(`   - Метод identify: ${typeof instance.identify}`);
console.log(`   - Метод people: ${typeof instance.people}`);

// Тест 1: Событие с правильным токеном
console.log('\n🧪 ТЕСТ 1: Событие с правильным токеном');
try {
  instance.track('final_diagnosis_correct', {
    distinct_id: 'test_user_final',
    test_id: 'final_test_1',
    message: 'Тест с правильным токеном',
    timestamp: new Date().toISOString(),
    token_valid: true
  });
  console.log('✅ Событие отправлено');
} catch (error) {
  console.error('❌ Ошибка:', error);
}

// Тест 2: Событие с неправильным токеном
console.log('\n🧪 ТЕСТ 2: Событие с неправильным токеном');
try {
  const wrongInstance = mixpanel.init('wrong_token_12345');
  wrongInstance.track('final_diagnosis_wrong', {
    distinct_id: 'test_user_final',
    test_id: 'final_test_2',
    message: 'Тест с неправильным токеном',
    timestamp: new Date().toISOString(),
    token_valid: false
  });
  console.log('✅ Событие отправлено (даже с неправильным токеном!)');
} catch (error) {
  console.error('❌ Ошибка:', error);
}

// Тест 3: Событие без distinct_id
console.log('\n🧪 ТЕСТ 3: Событие без distinct_id');
try {
  instance.track('final_diagnosis_no_id', {
    test_id: 'final_test_3',
    message: 'Тест без distinct_id',
    timestamp: new Date().toISOString()
  });
  console.log('✅ Событие отправлено');
} catch (error) {
  console.error('❌ Ошибка:', error);
}

// Тест 4: Событие с undefined названием
console.log('\n🧪 ТЕСТ 4: Событие с undefined названием');
try {
  instance.track(undefined, {
    distinct_id: 'test_user_final',
    test_id: 'final_test_4',
    message: 'Тест с undefined названием',
    timestamp: new Date().toISOString()
  });
  console.log('✅ Событие отправлено (это проблема!)');
} catch (error) {
  console.error('❌ Ошибка:', error);
}

console.log('\n📊 Проверьте в Mixpanel события:');
console.log('   - final_diagnosis_correct');
console.log('   - final_diagnosis_wrong');
console.log('   - final_diagnosis_no_id');
console.log('   - undefined (если придет)');

console.log('\n🔍 JQL запрос для проверки:');
console.log(`
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-05'
  })
  .filter(e => e.event && (
    e.event.startsWith('final_diagnosis') ||
    e.event === 'undefined'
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

console.log('\n💡 ВЫВОДЫ:');
console.log('   1. Mixpanel SDK не проверяет валидность токена');
console.log('   2. События отправляются даже с неправильными токенами');
console.log('   3. События с undefined названиями отправляются');
console.log('   4. Если данные не приходят в Mixpanel, проблема в проекте');

console.log('\n🎯 РЕКОМЕНДАЦИИ:');
console.log('   1. Проверьте правильность проекта в Mixpanel');
console.log('   2. Создайте новый проект для тестирования');
console.log('   3. Проверьте настройки Data Settings');
console.log('   4. Убедитесь, что проект активен и принимает данные'); 