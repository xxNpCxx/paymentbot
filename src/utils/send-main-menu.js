import { mainInlineMenu } from '../keyboards.js';

const REVIEW_GROUP_URL = process.env.REVIEW_GROUP_URL || 'https://t.me/your_review_group';
const NEWS_CHANNEL_URL = process.env.NEWS_CHANNEL_URL || 'https://t.me/your_news_channel';

export function sendMainMenu(ctx) {
  return ctx.replyWithPhoto(
    { source: 'banner.jpg' },
    {
      caption: `Обмен BTC LTC RUB\n[Отзывы](${REVIEW_GROUP_URL}) | [Новости](${NEWS_CHANNEL_URL})`,
      parse_mode: 'Markdown',
      reply_markup: mainInlineMenu().reply_markup
    }
  );
} 