#!/usr/bin/env node

/**
 * Тест для проверки логики клавиатур оператора
 * Запуск: node tests/operator-keyboard-test.mjs
 */

import { inlineWithMainMenuAndOperator, mainInlineMenu } from '../src/keyboards.js';

console.log('🧪 Тестирование логики клавиатур оператора...\n');

// Имитируем контекст обычного пользователя
const regularUserCtx = {
  from: {
    id: 123456789,
    username: 'regular_user',
    first_name: 'Обычный',
    last_name: 'Пользователь'
  }
};

// Имитируем контекст оператора
const operatorCtx = {
  from: {
    id: 161693997,
    username: 'operator_user',
    first_name: 'Оператор',
    last_name: 'Бота'
  }
};

// Функция для проверки прав оператора (копия из operator-utils.js)
function isOperator(ctx) {
  const operatorUsername = process.env.OPERATOR_USERNAME;
  const operatorChatId = process.env.OPERATOR_CHAT_ID;
  
  // Список дополнительных операторов (chat_id)
  const additionalOperators = [
    '161693997' // Дополнительный оператор
  ];
  
  return (
    (ctx.from?.username === operatorUsername) ||
    (ctx.from?.id?.toString() === operatorChatId) ||
    (additionalOperators.includes(ctx.from?.id?.toString()))
  );
}

console.log('✅ Проверка прав оператора:');
console.log('  - Обычный пользователь (123456789):', isOperator(regularUserCtx));
console.log('  - Оператор (161693997):', isOperator(operatorCtx));

// Тестируем генерацию клавиатур
console.log('\n✅ Тест генерации клавиатур:');

// Клавиатура для обычного пользователя
const regularKeyboard = inlineWithMainMenuAndOperator(mainInlineMenu(), false);
console.log('  - Клавиатура для обычного пользователя:');
console.log('    Кнопки в последнем ряду:', regularKeyboard.reply_markup.inline_keyboard[regularKeyboard.reply_markup.inline_keyboard.length - 1]);

// Клавиатура для оператора
const operatorKeyboard = inlineWithMainMenuAndOperator(mainInlineMenu(), true);
console.log('  - Клавиатура для оператора:');
console.log('    Кнопки в последнем ряду:', operatorKeyboard.reply_markup.inline_keyboard[operatorKeyboard.reply_markup.inline_keyboard.length - 1]);

// Проверяем количество кнопок в последнем ряду
const regularLastRow = regularKeyboard.reply_markup.inline_keyboard[regularKeyboard.reply_markup.inline_keyboard.length - 1];
const operatorLastRow = operatorKeyboard.reply_markup.inline_keyboard[operatorKeyboard.reply_markup.inline_keyboard.length - 1];

console.log('\n✅ Проверка количества кнопок:');
console.log('  - Обычный пользователь (последний ряд):', regularLastRow.length, 'кнопки');
console.log('  - Оператор (последний ряд):', operatorLastRow.length, 'кнопки');

// Проверяем наличие кнопки "Панель управления" у оператора
const hasOperatorPanel = operatorLastRow.some(btn => btn.callback_data === 'operator_panel');
const hasMainMenu = operatorLastRow.some(btn => btn.callback_data === 'main_menu');

console.log('\n✅ Проверка кнопок:');
console.log('  - У оператора есть кнопка "Главное меню":', hasMainMenu);
console.log('  - У оператора есть кнопка "Панель управления":', hasOperatorPanel);
console.log('  - У обычного пользователя есть кнопка "Главное меню":', regularLastRow.some(btn => btn.callback_data === 'main_menu'));

// Проверяем, что у обычного пользователя НЕТ кнопки "Панель управления"
const regularHasOperatorPanel = regularLastRow.some(btn => btn.callback_data === 'operator_panel');
console.log('  - У обычного пользователя есть кнопка "Панель управления":', regularHasOperatorPanel);

console.log('\n✅ Результаты тестирования:');
console.log('  - Оператор получает обе кнопки:', hasMainMenu && hasOperatorPanel);
console.log('  - Обычный пользователь получает только "Главное меню":', hasMainMenu && !regularHasOperatorPanel);
console.log('  - Логика работает корректно:', (hasMainMenu && hasOperatorPanel) && (hasMainMenu && !regularHasOperatorPanel));

console.log('\n✅ Тест клавиатур оператора завершён!');
console.log('\n📋 Ожидаемое поведение:');
console.log('1. Обычные пользователи видят только кнопку "🏠 Главное меню"');
console.log('2. Операторы видят две кнопки: "🏠 Главное меню" и "👨‍💼 Панель управления"');
console.log('3. Кнопка "Панель управления" вызывает команду /operator'); 