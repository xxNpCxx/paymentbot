import mixpanel from 'mixpanel';

console.log('🔍 Проверяем валидность токена...');

const TOKEN = 'ea204e6aa617a10143a66e805c84791c';

// Проверяем формат токена
console.log('📋 Анализ токена:');
console.log(`   - Длина: ${TOKEN.length} символов`);
console.log(`   - Формат: ${TOKEN.match(/^[a-f0-9]{32}$/) ? '✅ Правильный' : '❌ Неправильный'}`);
console.log(`   - Токен: ${TOKEN}`);

// Тест с разными токенами
const testTokens = [
  TOKEN,
  'ea204e6aa617a10143a66e805c84791c', // Текущий
  'test_token_invalid', // Неверный
  '12345678901234567890123456789012' // 32 символа, но неверный
];

console.log('\n🧪 Тестируем разные токены...');

for (let i = 0; i < testTokens.length; i++) {
  const token = testTokens[i];
  console.log(`\n${i + 1}. Тестируем токен: ${token}`);
  
  try {
    const instance = mixpanel.init(token);
    
    // Отправляем тестовое событие
    instance.track(`token_test_${i}`, {
      distinct_id: 'test_user_token',
      test_id: `token_test_${i}`,
      token_used: token,
      timestamp: new Date().toISOString()
    });
    
    console.log(`   ✅ Событие отправлено с токеном ${i + 1}`);
  } catch (error) {
    console.error(`   ❌ Ошибка с токеном ${i + 1}:`, error.message);
  }
}

console.log('\n📊 Проверьте в Mixpanel события:');
console.log('   - token_test_0');
console.log('   - token_test_1');
console.log('   - token_test_2');
console.log('   - token_test_3');

console.log('\n🔍 JQL запрос для проверки:');
console.log(`
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-05'
  })
  .filter(e => e.event && e.event.startsWith('token_test'))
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

console.log('\n💡 Возможные проблемы:');
console.log('   1. Токен неверный или устарел');
console.log('   2. Проект в Mixpanel неактивен');
console.log('   3. Настройки проекта блокируют данные');
console.log('   4. Сетевые проблемы');

console.log('\n🎯 Рекомендации:');
console.log('   1. Проверьте токен в настройках проекта Mixpanel');
console.log('   2. Создайте новый проект и получите новый токен');
console.log('   3. Проверьте настройки Data Settings в проекте');
console.log('   4. Убедитесь, что проект активен'); 