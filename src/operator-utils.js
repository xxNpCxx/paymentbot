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

// Получение chat_id оператора по username через Telegram API
export async function getOperatorChatId(username, botToken) {
  try {
    if (!username || !botToken) {
      console.warn('getOperatorChatId: отсутствуют username или botToken');
      return null;
    }
    
    // Убираем @ если есть
    const cleanUsername = username.replace('@', '');
    
    // Используем Telegram Bot API для получения информации о пользователе
    const response = await fetch(`https://api.telegram.org/bot${botToken}/getChat?chat_id=@${cleanUsername}`);
    const data = await response.json();
    
    if (data.ok && data.result) {
      const chatId = data.result.id;
      console.log(`✅ Получен chat_id для @${cleanUsername}: ${chatId}`);
      return chatId;
    } else {
      console.warn(`❌ Не удалось получить chat_id для @${cleanUsername}:`, data.description);
      return null;
    }
  } catch (error) {
    console.error('Ошибка при получении chat_id оператора:', error);
    return null;
  }
} 