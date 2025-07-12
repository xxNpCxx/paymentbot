#!/usr/bin/env node

/**
 * Тест для проверки обработчиков с новой логикой клавиатур
 * Запуск: node tests/handlers-test.mjs
 */

import { isOperator } from '../src/operator-utils.js';
import { inlineWithMainMenuAndOperator, mainInlineMenu } from '../src/keyboards.js';

console.log('🧪 Тестирование обработчиков с новой логикой клавиатур...\n');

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

console.log('✅ Проверка функции isOperator:');
console.log('  - Обычный пользователь:', isOperator(regularUserCtx));
console.log('  - Оператор:', isOperator(operatorCtx));

// Тестируем функцию inlineWithMainMenuAndOperator
console.log('\n✅ Тест функции inlineWithMainMenuAndOperator:');

// Для обычного пользователя
const regularKeyboard = inlineWithMainMenuAndOperator(mainInlineMenu(), false);
const regularLastRow = regularKeyboard.reply_markup.inline_keyboard[regularKeyboard.reply_markup.inline_keyboard.length - 1];

// Для оператора
const operatorKeyboard = inlineWithMainMenuAndOperator(mainInlineMenu(), true);
const operatorLastRow = operatorKeyboard.reply_markup.inline_keyboard[operatorKeyboard.reply_markup.inline_keyboard.length - 1];

console.log('  - Обычный пользователь получает клавиатуру:', !!regularKeyboard);
console.log('  - Оператор получает клавиатуру:', !!operatorKeyboard);

// Проверяем кнопки
const regularHasMainMenu = regularLastRow.some(btn => btn.callback_data === 'main_menu');
const regularHasOperatorPanel = regularLastRow.some(btn => btn.callback_data === 'operator_panel');
const operatorHasMainMenu = operatorLastRow.some(btn => btn.callback_data === 'main_menu');
const operatorHasOperatorPanel = operatorLastRow.some(btn => btn.callback_data === 'operator_panel');

console.log('\n✅ Проверка кнопок в клавиатурах:');
console.log('  Обычный пользователь:');
console.log('    - Кнопка "Главное меню":', regularHasMainMenu);
console.log('    - Кнопка "Панель управления":', regularHasOperatorPanel);
console.log('    - Количество кнопок в последнем ряду:', regularLastRow.length);

console.log('  Оператор:');
console.log('    - Кнопка "Главное меню":', operatorHasMainMenu);
console.log('    - Кнопка "Панель управления":', operatorHasOperatorPanel);
console.log('    - Количество кнопок в последнем ряду:', operatorLastRow.length);

// Проверяем логику
const logicCorrect = 
  regularHasMainMenu && !regularHasOperatorPanel && // Обычный пользователь
  operatorHasMainMenu && operatorHasOperatorPanel;   // Оператор

console.log('\n✅ Результат проверки логики:');
console.log('  - Логика работает корректно:', logicCorrect);

if (logicCorrect) {
  console.log('  ✅ Обычные пользователи видят только "Главное меню"');
  console.log('  ✅ Операторы видят обе кнопки');
  console.log('  ✅ Кнопка "Панель управления" скрыта от обычных пользователей');
} else {
  console.log('  ❌ Есть проблемы с логикой клавиатур');
}

console.log('\n✅ Тест обработчиков завершён!');
console.log('\n📋 Следующие шаги:');
console.log('1. Проверить, что все обработчики используют inlineWithMainMenuAndOperator');
console.log('2. Убедиться, что isOperator передаётся правильно');
console.log('3. Протестировать в реальном боте'); 