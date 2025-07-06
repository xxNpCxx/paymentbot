import analytics from './src/analytics.js';

console.log('🧪 Тестирование события purchase_cancelled...\n');

// Тест 1: Отмена на шаге выбора валюты
console.log('📝 Тест 1: Отмена на шаге выбора валюты');
analytics.trackPurchaseCancelled(123456789, 'testuser', 'BTC', null, 'currency_selection', 'user_cancelled');
console.log('✅ Событие отправлено\n');

// Тест 2: Отмена на шаге ввода суммы
console.log('📝 Тест 2: Отмена на шаге ввода суммы');
analytics.trackPurchaseCancelled(123456789, 'testuser', 'ETH', 0.5, 'amount_input', 'user_cancelled');
console.log('✅ Событие отправлено\n');

// Тест 3: Отмена на шаге оплаты
console.log('📝 Тест 3: Отмена на шаге оплаты');
analytics.trackPurchaseCancelled(123456789, 'testuser', 'USDT', 100, 'payment_step', 'user_cancelled');
console.log('✅ Событие отправлено\n');

// Тест 4: Возврат в главное меню
console.log('📝 Тест 4: Возврат в главное меню');
analytics.trackPurchaseCancelled(123456789, 'testuser', 'BTC', 0.1, 'confirmation', 'return_to_main_menu');
console.log('✅ Событие отправлено\n');

// Тест 5: Отмена без username
console.log('📝 Тест 5: Отмена без username');
analytics.trackPurchaseCancelled(987654321, null, 'ETH', 1.5, 'wallet_input', 'user_cancelled');
console.log('✅ Событие отправлено\n');

// Тест 6: Отмена без валюты и суммы
console.log('📝 Тест 6: Отмена без валюты и суммы');
analytics.trackPurchaseCancelled(555666777, 'anotheruser', null, null, 'unknown', 'user_cancelled');
console.log('✅ Событие отправлено\n');

console.log('🎉 Все тесты завершены!');
console.log('\n📊 Проверьте события в Mixpanel Live View или используйте JQL:');
console.log('SELECT * FROM events WHERE event = "purchase_cancelled" ORDER BY time DESC LIMIT 10'); 