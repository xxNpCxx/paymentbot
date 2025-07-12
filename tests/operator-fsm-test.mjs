#!/usr/bin/env node

/**
 * Простой тест для проверки FSM оператора
 * Запуск: node tests/operator-fsm-test.mjs
 */

import { operatorScene } from '../src/operator-fsm.js';

console.log('🧪 Тестирование FSM оператора...\n');

// Проверяем, что сцена экспортируется
console.log('✅ Сцена оператора экспортируется:', !!operatorScene);
console.log('✅ ID сцены:', operatorScene.id);

// Проверяем наличие обработчиков
console.log('✅ Обработчики сцены:');
console.log('  - enter:', !!operatorScene.enter);
console.log('  - leave:', !!operatorScene.leave);
console.log('  - action handlers:', Object.keys(operatorScene.action || {}).length);
console.log('  - text handlers:', !!operatorScene.on);

// Проверяем переменные окружения
console.log('\n🔧 Проверка переменных окружения:');
console.log('  - OPERATOR_USERNAME:', process.env.OPERATOR_USERNAME || 'не задан');
console.log('  - OPERATOR_CHAT_ID:', process.env.OPERATOR_CHAT_ID || 'не задан');

// Проверяем функцию isOperator
console.log('\n🔐 Проверка функции isOperator:');
const mockCtx = {
  from: {
    username: process.env.OPERATOR_USERNAME,
    id: parseInt(process.env.OPERATOR_CHAT_ID) || 0
  }
};

// Имитируем проверку прав (функция isOperator не экспортируется, но мы можем проверить логику)
const operatorUsername = process.env.OPERATOR_USERNAME;
const operatorChatId = process.env.OPERATOR_CHAT_ID;

// Список дополнительных операторов
const additionalOperators = ['161693997'];

const hasAccessByUsername = mockCtx.from.username === operatorUsername;
const hasAccessByChatId = mockCtx.from.id.toString() === operatorChatId;
const hasAccessByAdditional = additionalOperators.includes(mockCtx.from.id.toString());

console.log('  - Доступ по username:', hasAccessByUsername);
console.log('  - Доступ по chat_id:', hasAccessByChatId);
console.log('  - Доступ по дополнительному оператору:', hasAccessByAdditional);
console.log('  - Общий доступ:', hasAccessByUsername || hasAccessByChatId || hasAccessByAdditional);

// Тест дополнительного оператора
console.log('\n🔐 Тест дополнительного оператора:');
const additionalOperatorCtx = {
  from: {
    username: 'additional_operator',
    id: 161693997
  }
};

const additionalOperatorAccess = additionalOperators.includes(additionalOperatorCtx.from.id.toString());
console.log('  - Дополнительный оператор 161693997 имеет доступ:', additionalOperatorAccess);

console.log('\n✅ Тест FSM оператора завершён!');
console.log('\n📋 Инструкции для тестирования:');
console.log('1. Убедитесь, что OPERATOR_USERNAME или OPERATOR_CHAT_ID заданы в .env');
console.log('2. ИЛИ используйте дополнительного оператора с chat_id: 161693997');
console.log('3. Отправьте команду /operator в боте');
console.log('4. Должна открыться панель оператора с inline-кнопками');
console.log('5. Проверьте все функции: статистика, пользователи, блокировка, рассылка'); 