import { mainInlineMenu } from '../keyboards.js';
import { canAccess } from './auth-middleware.js';

const REVIEW_GROUP_URL = process.env.REVIEW_GROUP_URL || 'https://t.me/your_review_group';
const NEWS_CHANNEL_URL = process.env.NEWS_CHANNEL_URL || 'https://t.me/your_news_channel';

export function sendMainMenu(ctx) {
  // Сначала отправляем фото с inline клавиатурой
  const photoMessage = ctx.replyWithPhoto(
    { source: 'v2/images/banner.jpg' },
    {
      caption: `💱 ОБМЕН ВАЛЮТ\n\n` +
                `✅ НАДЕЖНО • БЫСТРО • 24/7\n\n` +
                `[Отзывы](${REVIEW_GROUP_URL}) | [Новости](${NEWS_CHANNEL_URL})`,
      parse_mode: 'Markdown',
      reply_markup: mainInlineMenu().reply_markup
    }
  );

  // Если у пользователя есть доступ к настройкам администратора, отправляем дополнительную reply keyboard
  if (canAccess(ctx, 'admin_settings')) {
    return Promise.all([
      photoMessage,
      ctx.reply('🔧 Админ панель', {
        reply_markup: {
          keyboard: [['⚙️ Настройки']],
          resize_keyboard: true,
          one_time_keyboard: false,
          persistent: true
        }
      })
    ]);
  }

  return photoMessage;
} 