import analytics from './src/analytics.js';

console.log('🧪 Тестирование исправленной аналитики бота...');

// Тестовые пользователи
const testUsers = [
  { id: 123456789, username: 'test_user_1' },
  { id: 987654321, username: 'test_user_2' },
  { id: 555666777, username: 'test_user_3' }
];

// Функция для тестирования событий
async function testAnalytics() {
  console.log('\n📊 Тестируем события аналитики...');
  
  for (const user of testUsers) {
    console.log(`\n👤 Тестируем пользователя: ${user.username} (${user.id})`);
    
    // 1. Начало сессии
    analytics.trackSessionStart(user.id, user.username);
    
    // 2. Нажатие кнопки
    analytics.trackButtonClickWithDetails(user.id, user.username, 'buy_btc', {
      page: 'main_menu',
      test: true
    });
    
    // 3. Начало покупки
    analytics.trackPurchaseStart(user.id, 'BTC', 0.001);
    
    // 4. Шаг покупки
    analytics.trackPurchaseStep(user.id, 'amount_input', 'BTC', {
      amount: 0.001,
      test: true
    });
    
    // 5. Завершение покупки
    analytics.trackPurchaseComplete(user.id, 'BTC', 0.001, true);
    
    // 6. Установка свойств пользователя
    analytics.setUserProperties(user.id, {
      username: user.username,
      platform: 'telegram',
      bot_user: true,
      created_at: new Date().toISOString(),
      test_user: true
    });
    
    // 7. Увеличение счетчика
    analytics.incrementUserProperty(user.id, 'total_purchases', 1);
    
    // Пауза между пользователями
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  
  console.log('\n✅ Все тестовые события отправлены!');
  console.log('🔍 Проверьте в Mixpanel:');
  console.log('   - Events: session_start, button_click, purchase_start, purchase_step, purchase_complete');
  console.log('   - Users должны быть правильно идентифицированы');
  console.log('   - Unique Users должны быть > 0');
}

// Запускаем тест
testAnalytics().catch(console.error); 