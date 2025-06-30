import { Markup } from 'telegraf';
import { NEWS_CHANNEL, OPERATOR_USERNAME } from './config.js';

export function mainMenu() {
  return Markup.keyboard([
    ['Купить BTC'],
    ['Купить XMR'],
    ['Купить LTC'],
    ['Купить USDT'],
    ['Купить ETH'],
    ['Поддержка оператора', 'Правила'],
    ['Продать биткойн', 'Новостной канал'],
  ]).resize();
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

export function operatorInlineKb() {
  return Markup.inlineKeyboard([
    Markup.button.url('Написать оператору', `https://t.me/${OPERATOR_USERNAME.replace('@', '')}`),
  ]);
}

export function newsInlineKb() {
  return Markup.inlineKeyboard([
    Markup.button.url('Перейти в канал', NEWS_CHANNEL),
  ]);
} 