/**
 * Утилиты для работы с операторами
 * Экспортирует функции для проверки прав оператора
 */

// Проверка прав оператора (та же логика, что и в operator-fsm.js)
export function isOperator(ctx) {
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

// Получение списка всех операторов
export function getOperatorsList() {
  const operators = [];
  
  if (process.env.OPERATOR_USERNAME) {
    operators.push({
      type: 'username',
      value: process.env.OPERATOR_USERNAME
    });
  }
  
  if (process.env.OPERATOR_CHAT_ID) {
    operators.push({
      type: 'chat_id',
      value: process.env.OPERATOR_CHAT_ID
    });
  }
  
  // Дополнительные операторы
  operators.push({
    type: 'chat_id',
    value: '161693997'
  });
  
  return operators;
} 