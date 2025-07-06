import analytics from './src/analytics.js';

// Тестовые данные
const testUsers = [
  { user_id: 123456789, username: 'crypto_buyer_1' },
  { user_id: 987654321, username: 'crypto_buyer_2' },
  { user_id: 555666777, username: 'crypto_buyer_3' }
];

const currencies = ['BTC', 'ETH', 'XMR', 'LTC'];
const paymentMethods = ['card', 'bank_transfer', 'crypto_wallet', 'mobile_payment'];

async function simulateStripeStylePayments() {
  console.log('🏦 Симуляция платежей в стиле Stripe...');
  
  for (const user of testUsers) {
    console.log(`\n👤 Пользователь: ${user.username}`);
    
    // Устанавливаем свойства пользователя
    analytics.setUserPropertiesWithUsername(user.user_id, user.username, {
      username: user.username,
      user_type: 'crypto_buyer',
      registration_date: new Date().toISOString()
    });
    
    // Симулируем несколько платежей
    for (let i = 0; i < 3; i++) {
      const currency = currencies[Math.floor(Math.random() * currencies.length)];
      const amount = Math.random() * 1000 + 100; // 100-1100 USD
      const paymentMethod = paymentMethods[Math.floor(Math.random() * paymentMethods.length)];
      
      console.log(`  💰 Платеж ${i + 1}: ${currency} на $${amount.toFixed(2)}`);
      
      // 1. Создание платежного намерения
      analytics.trackPaymentIntentCreated(user.user_id, user.username, 'USD', amount, paymentMethod);
      
      // Симулируем задержку обработки
      await new Promise(resolve => setTimeout(resolve, 200));
      
      // 2. Выбор способа оплаты
      analytics.trackPaymentMethodSelected(user.user_id, user.username, paymentMethod, 'USD', amount);
      
      // Симулируем задержку
      await new Promise(resolve => setTimeout(resolve, 300));
      
      // 3. Время обработки платежа
      const processingTime = Math.random() * 5000 + 1000; // 1-6 секунд
      analytics.trackPaymentProcessingTime(user.user_id, user.username, processingTime, 'USD', amount);
      
      // Симулируем задержку
      await new Promise(resolve => setTimeout(resolve, 200));
      
      // 4. Результат платежа (80% успех, 20% неудача)
      if (Math.random() > 0.2) {
        // Успешный платеж
        analytics.trackPaymentIntentSucceeded(user.user_id, user.username, 'USD', amount, paymentMethod, `txn_${Date.now()}`);
        
        // Покупка криптовалюты
        const cryptoAmount = amount / (Math.random() * 50000 + 20000); // Примерный курс
        analytics.trackCryptoPurchaseCompleted(user.user_id, user.username, currency, amount, cryptoAmount, amount / cryptoAmount);
        
        console.log(`    ✅ Платеж успешен`);
      } else {
        // Неудачный платеж
        const error = {
          code: 'card_declined',
          message: 'Your card was declined',
          type: 'card_error'
        };
        analytics.trackPaymentIntentFailed(user.user_id, user.username, 'USD', amount, error, paymentMethod);
        
        console.log(`    ❌ Платеж отклонен`);
        
        // Симулируем повторную попытку
        if (Math.random() > 0.5) {
          analytics.trackPaymentRetry(user.user_id, user.username, 'USD', amount, 1, error.message);
          console.log(`    🔄 Повторная попытка`);
        }
      }
      
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }
  
  console.log('\n🎉 Симуляция завершена!');
  console.log('📊 Проверьте аналитику в Mixpanel');
}

// Запускаем симуляцию
simulateStripeStylePayments().catch(console.error); 