import mixpanel from 'mixpanel';

console.log('🔍 Тестирование токена Mixpanel...');

const TOKEN = 'ea204e6aa617a10143a66e805c84791c';

// Тест 1: Проверка инициализации
console.log('1. Проверка инициализации...');
const instance = mixpanel.init(TOKEN);
console.log('Mixpanel instance:', instance ? '✅ Создан' : '❌ Ошибка');

// Тест 2: Отправка тестового события
console.log('\n2. Отправка тестового события...');
try {
  instance.track('test_token_check', {
    test_property: 'test_value',
    timestamp: new Date().toISOString(),
    token: TOKEN
  });
  console.log('✅ Тестовое событие отправлено');
} catch (error) {
  console.error('❌ Ошибка отправки:', error);
}

// Тест 3: Отправка события с user_id
console.log('\n3. Отправка события с user_id...');
try {
  instance.track('test_user_event', {
    user_id: 123456,
    username: 'testuser',
    platform: 'telegram',
    timestamp: new Date().toISOString()
  });
  console.log('✅ Событие с user_id отправлено');
} catch (error) {
  console.error('❌ Ошибка отправки:', error);
}

// Тест 4: Проверка конфигурации
console.log('\n4. Конфигурация Mixpanel:');
console.log('Token:', TOKEN);
console.log('Host:', instance.config.host);
console.log('Protocol:', instance.config.protocol);

console.log('\n🏁 Тестирование завершено');
console.log('💡 Проверьте в Mixpanel, появились ли события "test_token_check" и "test_user_event"'); 