import { Markup } from 'telegraf';
import { NEWS_CHANNEL, OPERATOR_USERNAME, CURRENCIES } from './config.js';

// Чистая функция для формирования массива кнопок главного меню
export function buildMainMenuRows(currencies = CURRENCIES) {
  const buyRows = Object.keys(currencies).map(cur => [`💸 Купить ${cur}`]);
  return [
    ...buyRows,
    ['💰 Мои сделки'],
    ['👥 Рефферальная система'],
    ['🆘 Поддержка оператора'],
    ['📜 Правила'],
    ['💰 Продать биткойн'],
    ['📰 Новостной канал'],
    ['⭐️ Отзывы'],
  ];
}

// Чистая функция для формирования массива inline-кнопок главного меню
export function buildMainInlineMenuRows(currencies = CURRENCIES, newsChannel = NEWS_CHANNEL) {
  const buyRows = Object.keys(currencies).map(cur => [{ text: `💸 Купить ${cur}`, callback_data: `buy_${cur}` }]);
  return [
    ...buyRows,
    [{ text: '💰 Мои сделки', callback_data: 'user_deals_panel' }],
    [{ text: '👥 Рефферальная система', callback_data: 'referral_system' }],
    [{ text: '🆘 Поддержка оператора', callback_data: 'support' }],
    [{ text: '📜 Правила', callback_data: 'rules' }],
    [{ text: '💰 Продать биткойн', callback_data: 'sell_btc' }],
    [{ text: '📰 Новостной канал', url: newsChannel }],
    [{ text: '⭐️ Отзывы', url: 'https://t.me/review413n_obmen' }],
  ];
}

export function mainInlineMenu() {
  const rows = buildMainInlineMenuRows();
  // Преобразуем в формат Markup.button.callback/url
  const markupRows = rows.map(row =>
    row.map(btn =>
      btn.callback_data
        ? Markup.button.callback(btn.text, btn.callback_data)
        : Markup.button.url(btn.text, btn.url)
    )
  );
  return Markup.inlineKeyboard(markupRows);
}

export function operatorInlineKb() {
  const username = OPERATOR_USERNAME ? OPERATOR_USERNAME.replace('@', '') : '';
  return Markup.inlineKeyboard([
    Markup.button.url('Написать оператору', username ? `https://t.me/${username}` : 'https://t.me/')
  ]);
}

export function newsInlineKb() {
  return Markup.inlineKeyboard([
    Markup.button.url('Перейти в канал', NEWS_CHANNEL),
  ]);
}

// Функция для создания клавиатуры с кнопкой "Панель управления" (только для операторов)
export function operatorPanelButton() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('👨‍💼 Панель управления', 'operator_panel')]
  ]);
}

// Функция для формирования reply-клавиатуры с "Главное меню" и "Панель управления" для операторов
export function mainReplyMenu(isOperator = false, isAdmin = false) {
  console.log('[mainReplyMenu] isOperator:', isOperator, 'isAdmin:', isAdmin);
  if (isAdmin) {
    const kb = [['🏠 Главное меню', '⚙️ Настройки', '👨‍💼 Панель управления']];
    console.log('[mainReplyMenu] admin keyboard:', kb);
    return Markup.keyboard(kb).resize().persistent();
  }
  if (isOperator) {
    const kb = [['🏠 Главное меню', '👨‍💼 Панель управления']];
    console.log('[mainReplyMenu] operator keyboard:', kb);
    return Markup.keyboard(kb).resize().persistent();
  } else {
    const kb = [['🏠 Главное меню']];
    console.log('[mainReplyMenu] user keyboard:', kb);
    return Markup.keyboard(kb).resize().persistent();
  }
}

export function adminSettingsButton(userId) {
  if (userId === 161693997) {
    return Markup.inlineKeyboard([
      [Markup.button.callback('⚙️ Настройки', 'admin_settings')]
    ]);
  }
  return null;
} 