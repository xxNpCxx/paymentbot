const Analytics = require('./src/analytics');

// Создаем экземпляр аналитики
const analytics = new Analytics();

// Тестовые данные пользователей
const testUsers = [
  { user_id: 123456789, username: 'test_user_1' },
  { user_id: 987654321, username: 'test_user_2' },
  { user_id: 555666777, username: 'test_user_3' }
];

async function sendTestPurchaseEvents() {
  console.log('🚀 Отправка тестовых событий покупок...');
  
  for (const user of testUsers) {
    console.log(`\n📊 Отправка событий для пользователя: ${user.username} (ID: ${user.user_id})`);
    
    // Устанавливаем свойства пользователя
    analytics.setUserPropertiesWithUsername(user.user_id, user.username, {
      username: user.username,
      test_user: true,
      test_timestamp: new Date().toISOString()
    });
    
    // Отправляем события по шагам покупки
    const steps = ['start', 'product_selection', 'payment_method', 'confirmation', 'completed'];
    
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      console.log(`  → Шаг: ${step}`);
      
      analytics.track('purchase_step', user.user_id, {
        step: step,
        step_number: i + 1,
        username: user.username,
        test_event: true,
        test_id: `purchase_${user.user_id}_${Date.now()}_${i}`
      });
      
      // Небольшая задержка между событиями
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    // Отправляем финальное событие покупки
    analytics.track('purchase_completed', user.user_id, {
      username: user.username,
      test_event: true,
      test_id: `completed_${user.user_id}_${Date.now()}`
    });
    
    console.log(`  ✅ Завершено для ${user.username}`);
  }
  
  console.log('\n🎉 Все тестовые события отправлены!');
  console.log('📋 Проверьте Mixpanel через 1-2 минуты');
}

// Запускаем отправку
sendTestPurchaseEvents().catch(console.error); 