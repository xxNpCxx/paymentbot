import mixpanel from 'mixpanel';

console.log('🚀 Отправляем тестовые события с правильной идентификацией пользователей...');

const TOKEN = 'ea204e6aa617a10143a66e805c84791c';
const instance = mixpanel.init(TOKEN);

// Функция для отправки события с идентификацией пользователя
function sendEventWithUser(eventName, properties, userId) {
  try {
    // Сначала идентифицируем пользователя
    instance.identify(userId);
    
    // Устанавливаем свойства пользователя
    instance.people.set({
      $username: properties.username,
      $email: `${properties.username}@telegram.com`,
      $first_name: properties.username,
      platform: 'telegram',
      bot_user: true,
      created_at: new Date().toISOString()
    });
    
    // Отправляем событие
    instance.track(eventName, {
      ...properties,
      distinct_id: userId,
      $user_id: userId,
      $username: properties.username
    });
    
    console.log(`✅ Событие "${eventName}" отправлено для пользователя ${userId}`);
    return true;
  } catch (error) {
    console.error(`❌ Ошибка отправки события "${eventName}":`, error);
    return false;
  }
}

// Тестовые пользователи
const testUsers = [
  { id: 'user_001', username: 'test_user_1' },
  { id: 'user_002', username: 'test_user_2' },
  { id: 'user_003', username: 'test_user_3' }
];

// Отправляем события для каждого пользователя
testUsers.forEach((user, index) => {
  setTimeout(() => {
    console.log(`\n👤 Отправляем события для пользователя: ${user.username} (${user.id})`);
    
    // Событие 1: Нажатие кнопки
    sendEventWithUser('button_click', {
      button_type: 'test_button',
      button_text: 'Test Button',
      page: 'main_menu',
      test_id: Date.now() + index,
      timestamp: new Date().toISOString(),
      platform: 'telegram',
      username: user.username
    }, user.id);
    
    // Событие 2: Начало покупки
    sendEventWithUser('purchase_start', {
      product_id: 'test_product',
      product_name: 'Test Product',
      price: 100,
      currency: 'RUB',
      test_id: Date.now() + index + 1000,
      timestamp: new Date().toISOString(),
      platform: 'telegram',
      username: user.username
    }, user.id);
    
    // Событие 3: Завершение покупки
    setTimeout(() => {
      sendEventWithUser('purchase_complete', {
        product_id: 'test_product',
        product_name: 'Test Product',
        price: 100,
        currency: 'RUB',
        payment_method: 'test_payment',
        test_id: Date.now() + index + 2000,
        timestamp: new Date().toISOString(),
        platform: 'telegram',
        username: user.username
      }, user.id);
    }, 2000);
    
  }, index * 3000); // Отправляем каждые 3 секунды
});

console.log('\n📊 Все события будут отправлены в течение 9 секунд...');
console.log('🔍 Проверьте в Mixpanel:');
console.log('   - Events: button_click, purchase_start, purchase_complete');
console.log('   - Users: test_user_1, test_user_2, test_user_3');
console.log('   - Unique Users должны быть > 0'); 