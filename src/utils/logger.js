/**
 * Утилита для управления логами через переменные окружения
 */

// Функция для проверки включен ли тип логов
const isLogEnabled = (logType) => {
  return process.env[logType] === "true";
};

// Базовая функция логирования
const createLogger = (logType, prefix, color = "") => {
  return (...args) => {
    if (isLogEnabled(logType)) {
      console.log(color + prefix, ...args, "\x1b[0m"); // Сброс цвета в конце
    }
  };
};

// Экспортируемые логгеры
export const logger = {
  // Основные отладочные логи
  debug: createLogger("DEBUG_LOGS", "[DEBUG]", "\x1b[36m"), // Cyan

  // МЕГА подробные логи
  mega: createLogger("MEGA_LOGS", "🚀 [MEGA]", "\x1b[33m"), // Yellow
  megaCritical: createLogger("MEGA_LOGS", "🎯 [CRITICAL]", "\x1b[31m"), // Red
  megaScene: createLogger("MEGA_LOGS", "🎬 [MEGA]", "\x1b[35m"), // Magenta
  megaBuy: createLogger("MEGA_LOGS", "💰 [MEGA]", "\x1b[32m"), // Green
  megaGlobal: createLogger("MEGA_LOGS", "🔄 [MEGA]", "\x1b[34m"), // Blue
  megaStage: createLogger("MEGA_LOGS", "🎭 [MEGA]", "\x1b[37m"), // White

  // FSM/Сцены логи
  fsm: createLogger("FSM_LOGS", "[FSM]", "\x1b[35m"), // Magenta
  scene: createLogger("FSM_LOGS", "💬 [SCENE]", "\x1b[36m"), // Cyan

  // Комментарии-выводы по шагам логики (включаются COMMENT_LOGS=true)
  comment: createLogger("COMMENT_LOGS", "🧠 [ВЫВОД]", "\x1b[96m"),
  inference: createLogger("COMMENT_LOGS", "🧠 [ВЫВОД]", "\x1b[96m"),

  // Всегда включенные логи (ошибки, важные события)
  error: (...args) => console.error("\x1b[31m❌ [ERROR]", ...args, "\x1b[0m"),
  info: (...args) => console.log("\x1b[32m✅ [INFO]", ...args, "\x1b[0m"),
  warn: (...args) => console.warn("\x1b[33m⚠️ [WARN]", ...args, "\x1b[0m"),
};

// Специальные логгеры для совместимости
export const megaLog = {
  start: (...args) => logger.mega("===== НОВОЕ СОБЫТИЕ НАЧАЛО =====", ...args),
  end: (...args) => logger.mega("===== СОБЫТИЕ ЗАВЕРШЕНО =====", ...args),
  critical: (...args) => logger.megaCritical(...args),
  scene: (...args) => logger.megaScene(...args),
  buy: (...args) => logger.megaBuy(...args),
  global: (...args) => logger.megaGlobal(...args),
  stage: (...args) => logger.megaStage(...args),
};

export default logger;
