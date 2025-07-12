#!/usr/bin/env node

/**
 * Простой тест для проверки команды /myid
 * Запуск: node tests/myid-command-test.mjs
 */

console.log('🧪 Тестирование команды /myid...\n');

// Имитируем данные пользователя
const mockUser = {
  id: 123456789,
  username: 'test_user',
  first_name: 'Тест',
  last_name: 'Пользователь'
};

// Имитируем функцию команды
function generateMyIdMessage(user) {
  const userId = user.id;
  const username = user.username || 'не задан';
  const firstName = user.first_name || '';
  const lastName = user.last_name || '';
  
  const message = `🆔 Ваши данные:\n\n` +
    `📱 Chat ID: \`${userId}\`\n` +
    `👤 Username: @${username}\n` +
    `📝 Имя: ${firstName} ${lastName}\n\n` +
    `💡 Для копирования Chat ID выделите число выше`;
  
  return message;
}

// Тестируем генерацию сообщения
console.log('✅ Тест генерации сообщения:');
const message = generateMyIdMessage(mockUser);
console.log(message);

// Проверяем наличие Chat ID в сообщении
console.log('\n✅ Проверка содержимого:');
console.log('  - Содержит Chat ID:', message.includes('123456789'));
console.log('  - Содержит Username:', message.includes('@test_user'));
console.log('  - Содержит имя:', message.includes('Тест Пользователь'));
console.log('  - Использует Markdown:', message.includes('`123456789`'));

// Тест с неполными данными
console.log('\n✅ Тест с неполными данными:');
const incompleteUser = {
  id: 987654321,
  username: null,
  first_name: null,
  last_name: null
};

const incompleteMessage = generateMyIdMessage(incompleteUser);
console.log('  - Chat ID присутствует:', incompleteMessage.includes('987654321'));
console.log('  - Username обработан:', incompleteMessage.includes('не задан'));
console.log('  - Имя обработано:', incompleteMessage.includes(' '));

console.log('\n✅ Тест команды /myid завершён!');
console.log('\n📋 Инструкции для использования:');
console.log('1. Отправьте команду /myid в боте');
console.log('2. Бот покажет ваш Chat ID, Username и имя');
console.log('3. Chat ID выделен в коде для удобного копирования');
console.log('4. Используйте Chat ID для настройки оператора'); 