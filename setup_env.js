import fs from 'fs';
import path from 'path';

console.log('🔧 Настройка переменных окружения...');

const envTemplate = `# Telegram Bot Configuration
BOT_TOKEN=your_telegram_bot_token_here

# Operator Configuration
OPERATOR_USERNAME=@your_operator_username
OPERATOR_CHAT_ID=your_operator_chat_id_here

# Mixpanel Analytics
MIXPANEL_TOKEN=ea204e6aa617a10143a66e805c84791c

# Server Configuration
PORT=3000
WEBHOOK_URL=https://your-app-name.onrender.com

# Environment
NODE_ENV=production

# Optional: Database Configuration (if needed)
# DATABASE_URL=your_database_url_here

# Optional: Redis Configuration (if needed)
# REDIS_URL=your_redis_url_here

# Optional: Logging
LOG_LEVEL=info
`;

const envPath = path.join(process.cwd(), '.env');

// Проверяем, существует ли уже файл .env
if (fs.existsSync(envPath)) {
  console.log('⚠️  Файл .env уже существует!');
  console.log('📝 Если хотите перезаписать, удалите файл .env и запустите скрипт снова.');
  process.exit(0);
}

try {
  // Создаем файл .env
  fs.writeFileSync(envPath, envTemplate);
  console.log('✅ Файл .env создан успешно!');
  console.log('');
  console.log('📋 Следующие шаги:');
  console.log('1. Откройте файл .env в редакторе');
  console.log('2. Замените "your_telegram_bot_token_here" на ваш токен бота');
  console.log('3. Замените "your_operator_username" на username оператора');
  console.log('4. При необходимости укажите OPERATOR_CHAT_ID');
  console.log('5. Обновите WEBHOOK_URL для вашего деплоя');
  console.log('');
  console.log('🔗 Как получить BOT_TOKEN:');
  console.log('   - Найдите @BotFather в Telegram');
  console.log('   - Отправьте /newbot');
  console.log('   - Следуйте инструкциям');
  console.log('');
  console.log('🔗 Как получить OPERATOR_CHAT_ID:');
  console.log('   - Добавьте бота в чат с оператором');
  console.log('   - Отправьте команду /getchatid боту');
  console.log('');
  console.log('⚠️  ВАЖНО: Файл .env уже добавлен в .gitignore для безопасности');
} catch (error) {
  console.error('❌ Ошибка создания файла .env:', error.message);
  process.exit(1);
} 