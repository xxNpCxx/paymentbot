import mixpanel from 'mixpanel';

console.log('🔍 Детальное тестирование Mixpanel...');

const TOKEN = 'ea204e6aa617a10143a66e805c84791c';

// Тест 1: Проверка инициализации
console.log('1. Проверка инициализации...');
const instance = mixpanel.init(TOKEN, {
  debug: true,  // Включаем отладку
  verbose: true // Подробные логи
});

console.log('Mixpanel instance:', instance ? '✅ Создан' : '❌ Ошибка');
console.log('Config:', instance.config);

// Тест 2: Отправка события с отладкой
console.log('\n2. Отправка события с отладкой...');
try {
  const testEvent = {
    event: 'detailed_test_event',
    properties: {
      test_property: 'test_value',
      timestamp: new Date().toISOString(),
      token: TOKEN,
      test_id: Date.now()
    }
  };
  
  console.log('Отправляем событие:', testEvent);
  instance.track('detailed_test_event', testEvent.properties);
  console.log('✅ Событие отправлено');
} catch (error) {
  console.error('❌ Ошибка отправки:', error);
}

// Тест 3: Проверка API endpoint
console.log('\n3. Проверка API endpoint...');
console.log('Host:', instance.config.host);
console.log('Protocol:', instance.config.protocol);
console.log('Full URL:', `${instance.config.protocol}://${instance.config.host}`);

// Тест 4: Отправка события как в боте
console.log('\n4. Отправка события как в боте...');
try {
  const botEvent = {
    event: 'button_click',
    properties: {
      button_name: 'test_button',
      button_type: 'test',
      button_category: 'test',
      user_id: 123456,
      username: 'testuser',
      has_username: true,
      timestamp: new Date().toISOString(),
      platform: 'telegram'
    }
  };
  
  console.log('Отправляем событие бота:', botEvent);
  instance.track('button_click', botEvent.properties);
  console.log('✅ Событие бота отправлено');
} catch (error) {
  console.error('❌ Ошибка отправки события бота:', error);
}

// Тест 5: Проверка people API
console.log('\n5. Проверка People API...');
try {
  instance.people.set(123456, {
    username: 'testuser',
    has_username: true,
    first_seen: new Date().toISOString(),
    platform: 'telegram'
  });
  console.log('✅ People API работает');
} catch (error) {
  console.error('❌ Ошибка People API:', error);
}

console.log('\n🏁 Детальное тестирование завершено');
console.log('💡 Проверьте в Mixpanel события:');
console.log('   - detailed_test_event');
console.log('   - button_click');
console.log('   - test_token_check (из предыдущего теста)'); 