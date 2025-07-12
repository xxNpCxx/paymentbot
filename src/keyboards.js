import { Markup } from 'telegraf';
import { NEWS_CHANNEL, OPERATOR_USERNAME, CURRENCIES } from './config.js';

// Чистая функция для формирования массива кнопок главного меню
export function buildMainMenuRows(currencies = CURRENCIES) {
  const buyRows = Object.keys(currencies).map(cur => [`Купить ${cur}`]);
  return [
    ...buyRows,
    ['Рефферальная система'],
    ['Поддержка оператора'],
    ['Правила'],
    ['Продать биткойн'],
    ['Новостной канал'],
    ['Отзывы'],
  ];
}

// Чистая функция для формирования массива inline-кнопок главного меню
export function buildMainInlineMenuRows(currencies = CURRENCIES, newsChannel = NEWS_CHANNEL) {
  const buyRows = Object.keys(currencies).map(cur => [{ text: `Купить ${cur}`, callback_data: `buy_${cur}` }]);
  return [
    ...buyRows,
    [{ text: 'Рефферальная система', callback_data: 'referral_system' }],
    [{ text: 'Поддержка оператора', callback_data: 'support' }],
    [{ text: 'Правила', callback_data: 'rules' }],
    [{ text: 'Продать биткойн', callback_data: 'sell_btc' }],
    [{ text: 'Новостной канал', url: newsChannel }],
    [{ text: 'Отзывы', url: 'https://t.me/review413n_obmen' }],
  ];
}

export function mainMenu() {
  return Markup.keyboard(buildMainMenuRows()).resize();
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

export function cancelKb() {
  return Markup.keyboard([['Отмена']]).resize();
}

export function payKb(amountRub) {
  return Markup.keyboard([
    [`Оплатить по СБП (${amountRub} RUB)`, 'Отмена'],
  ]).resize();
}

export function confirmKb() {
  return Markup.keyboard([
    ['Подтвердить', 'Отмена'],
  ]).resize();
}

export function mainMenuButton() {
  return Markup.keyboard([['🏠 Главное меню']]).resize().persistent();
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

// Функция для комбинирования inline-клавиатуры с кнопкой "Главное меню"
export function inlineWithMainMenu(inlineKeyboard) {
  const keyboard = inlineKeyboard.reply_markup.inline_keyboard;
  keyboard.push([Markup.button.callback('🏠 Главное меню', 'main_menu')]);
  return Markup.inlineKeyboard(keyboard);
}

// Функция для создания клавиатуры с кнопками "Главное меню" и "Панель управления" для операторов
export function inlineWithMainMenuAndOperator(inlineKeyboard, isOperator = false) {
  const keyboard = inlineKeyboard.reply_markup.inline_keyboard;
  
  if (isOperator) {
    // Для операторов: две кнопки в одном ряду
    keyboard.push([
      Markup.button.callback('🏠 Главное меню', 'main_menu'),
      Markup.button.callback('👨‍💼 Панель управления', 'operator_panel')
    ]);
  } else {
    // Для обычных пользователей: только кнопка "Главное меню"
    keyboard.push([Markup.button.callback('🏠 Главное меню', 'main_menu')]);
  }
  
  return Markup.inlineKeyboard(keyboard);
}

// Функция для создания клавиатуры с кнопкой "Панель управления" (только для операторов)
export function operatorPanelButton() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('👨‍💼 Панель управления', 'operator_panel')]
  ]);
} 