import { Markup } from 'telegraf';
import { NEWS_CHANNEL, OPERATOR_USERNAME } from './config.js';

export function mainMenu() {
  return Markup.keyboard([
    ['Купить BTC', 'Купить XMR'],
    ['Купить LTC', 'Купить USDT'],
    ['Купить ETH'],
    ['Рефферальная система'],
    ['Поддержка оператора'],
    ['Правила'],
    ['Продать биткойн'],
    ['Новостной канал'],
    ['Отзывы'],
  ]).resize();
}

export function mainInlineMenu() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('Купить BTC', 'buy_BTC')],
    [Markup.button.callback('Купить XMR', 'buy_XMR')],
    [Markup.button.callback('Купить LTC', 'buy_LTC')],
    [Markup.button.callback('Купить USDT', 'buy_USDT')],
    [Markup.button.callback('Купить ETH', 'buy_ETH')],
    [Markup.button.callback('Рефферальная система', 'referral_system')],
    [Markup.button.callback('Поддержка оператора', 'support')],
    [Markup.button.callback('Правила', 'rules')],
    [Markup.button.callback('Продать биткойн', 'sell_btc')],
    [Markup.button.url('Новостной канал', NEWS_CHANNEL)],
    [Markup.button.url('Отзывы', 'https://t.me/+Z2Mw8R29YIE2Mjky')],
  ]);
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