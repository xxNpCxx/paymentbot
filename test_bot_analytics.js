import analytics from './src/analytics.js';

console.log('🧪 Тестируем аналитику бота...');

// Тест 1: Проверяем, что analytics объект существует
console.log('\n1️⃣ Проверяем объект analytics:');
console.log('   - analytics:', typeof analytics);
console.log('   - analytics.track:', typeof analytics.track);
console.log('   - analytics.trackError:', typeof analytics.trackError);

// Тест 2: Симулируем вызов trackError из bot.js
console.log('\n2️⃣ Симулируем вызов trackError (строка 54 в bot.js):');
try {
  const userId = 123456789;
  const error = new Error('Тестовая ошибка');
  const context = {
    context: 'global_handler',
    scene: 'none',
    username: 'test_user'
  };
  
  console.log('   - Вызываем analytics.trackError...');
  analytics.trackError(userId, error, context);
  console.log('   ✅ trackError вызван успешно');
} catch (error) {
  console.error('   ❌ Ошибка в trackError:', error);
}

// Тест 3: Симулируем вызов trackSessionStart из menu.js
console.log('\n3️⃣ Симулируем вызов trackSessionStart (строка 12 в menu.js):');
try {
  const userId = 123456789;
  const username = 'test_user';
  
  console.log('   - Вызываем analytics.trackSessionStart...');
  analytics.trackSessionStart(userId, username);
  console.log('   ✅ trackSessionStart вызван успешно');
} catch (error) {
  console.error('   ❌ Ошибка в trackSessionStart:', error);
}

// Тест 4: Симулируем вызов trackButtonClickWithDetails из menu.js
console.log('\n4️⃣ Симулируем вызов trackButtonClickWithDetails (строка 25 в menu.js):');
try {
  const userId = 123456789;
  const username = 'test_user';
  const buttonName = 'buy_BTC';
  const context = {
    currency: 'BTC',
    action_type: 'start_purchase'
  };
  
  console.log('   - Вызываем analytics.trackButtonClickWithDetails...');
  analytics.trackButtonClickWithDetails(userId, username, buttonName, context);
  console.log('   ✅ trackButtonClickWithDetails вызван успешно');
} catch (error) {
  console.error('   ❌ Ошибка в trackButtonClickWithDetails:', error);
}

// Тест 5: Симулируем вызов trackPurchaseStep из buy.js
console.log('\n5️⃣ Симулируем вызов trackPurchaseStep (строка 25 в buy.js):');
try {
  const userId = 123456789;
  const step = 'enter';
  const currency = 'BTC';
  
  console.log('   - Вызываем analytics.trackPurchaseStep...');
  analytics.trackPurchaseStep(userId, step, currency);
  console.log('   ✅ trackPurchaseStep вызван успешно');
} catch (error) {
  console.error('   ❌ Ошибка в trackPurchaseStep:', error);
}

console.log('\n📊 Проверьте в Mixpanel события:');
console.log('   - error (ошибки)');
console.log('   - session_start (начало сессии)');
console.log('   - button_click (нажатия кнопок)');
console.log('   - purchase_step (шаги покупки)');

console.log('\n🔍 JQL запрос для проверки:');
console.log(`
function main() {
  return Events({
    from_date: '2025-07-05',
    to_date: '2025-07-05'
  })
  .filter(e => e.event && (
    e.event === 'error' || 
    e.event === 'session_start' || 
    e.event === 'button_click' || 
    e.event === 'purchase_step'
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