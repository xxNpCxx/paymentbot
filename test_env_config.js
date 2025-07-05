import dotenv from 'dotenv';
import { BOT_TOKEN, OPERATOR_USERNAME, OPERATOR_CHAT_ID } from './src/config.js';

// Загружаем переменные окружения
dotenv.config();

console.log('🔧 Тестирование конфигурации переменных окружения...');

console.log('\n📋 Проверка переменных:');
console.log(`   - BOT_TOKEN: ${BOT_TOKEN ? '✅ Установлен' : '❌ Не установлен'}`);
console.log(`   - OPERATOR_USERNAME: ${OPERATOR_USERNAME ? '✅ Установлен' : '❌ Не установлен'}`);
console.log(`   - OPERATOR_CHAT_ID: ${OPERATOR_CHAT_ID ? '✅ Установлен' : '❌ Не установлен'}`);
console.log(`   - MIXPANEL_TOKEN: ${process.env.MIXPANEL_TOKEN ? '✅ Установлен' : '❌ Не установлен'}`);

console.log('\n📊 Значения переменных:');
console.log(`   - BOT_TOKEN: ${BOT_TOKEN ? `${BOT_TOKEN.substring(0, 10)}...` : 'не установлен'}`);
console.log(`   - OPERATOR_USERNAME: ${OPERATOR_USERNAME || 'не установлен'}`);
console.log(`   - OPERATOR_CHAT_ID: ${OPERATOR_CHAT_ID || 'не установлен'}`);
console.log(`   - MIXPANEL_TOKEN: ${process.env.MIXPANEL_TOKEN ? `${process.env.MIXPANEL_TOKEN.substring(0, 10)}...` : 'не установлен'}`);

// Проверяем обязательные переменные
const requiredVars = ['BOT_TOKEN', 'OPERATOR_USERNAME'];
const missingVars = requiredVars.filter(varName => !process.env[varName]);

if (missingVars.length > 0) {
  console.log('\n❌ ОШИБКА: Отсутствуют обязательные переменные:');
  missingVars.forEach(varName => {
    console.log(`   - ${varName}`);
  });
  console.log('\n📝 Решение:');
  console.log('   1. Откройте файл .env');
  console.log('   2. Заполните обязательные переменные');
  console.log('   3. Перезапустите тест');
} else {
  console.log('\n✅ Все обязательные переменные установлены!');
}

// Проверяем формат BOT_TOKEN
if (BOT_TOKEN) {
  const tokenFormat = /^\d+:[A-Za-z0-9_-]+$/.test(BOT_TOKEN);
  console.log(`   - Формат BOT_TOKEN: ${tokenFormat ? '✅ Правильный' : '❌ Неправильный'}`);
}

// Проверяем формат OPERATOR_USERNAME
if (OPERATOR_USERNAME) {
  const usernameFormat = /^@?[a-zA-Z0-9_]{5,}$/.test(OPERATOR_USERNAME);
  console.log(`   - Формат OPERATOR_USERNAME: ${usernameFormat ? '✅ Правильный' : '❌ Неправильный'}`);
}

console.log('\n📋 Следующие шаги:');
if (missingVars.length > 0) {
  console.log('1. Заполните обязательные переменные в файле .env');
  console.log('2. Перезапустите тест');
} else {
  console.log('1. ✅ Конфигурация готова к работе');
  console.log('2. Запустите бота командой: npm start');
  console.log('3. Или в режиме разработки: npm run dev');
}

console.log('\n🔗 Полезные команды:');
console.log('   - node setup_env.js - создать .env файл');
console.log('   - npm start - запустить бота');
console.log('   - npm run dev - запустить в режиме разработки');
console.log('   - node test_bot_analytics.js - протестировать аналитику'); 