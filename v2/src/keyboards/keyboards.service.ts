import { Injectable } from '@nestjs/common';
import { Markup } from 'telegraf';
import { SettingsService } from '../settings/settings.service';

@Injectable()
export class KeyboardsService {
  constructor(private readonly settings: SettingsService) {}

  mainReply(isOperator: boolean, isAdmin = false) {
    if (isOperator || isAdmin) {
      return Markup.keyboard([["🏠 Главное меню", "👨‍💼 Панель управления"]]).resize().persistent();
    }
    return Markup.keyboard([["🏠 Главное меню"]]).resize().persistent();
  }

  mainInline(newsChannel = process.env.NEWS_CHANNEL) {
    const currencies = { BTC: 'bitcoin', LTC: 'litecoin' } as const;
    const buyRows = Object.keys(currencies).map((cur) => [Markup.button.callback(`💸 Купить ${cur}`, `buy_${cur}`)]);
    const rows = [
      ...buyRows,
      [Markup.button.callback('💰 Мои сделки', 'user_deals_panel')],
      [Markup.button.callback('👥 Рефферальная система', 'referral_system')],
      [Markup.button.callback('🆘 Поддержка оператора', 'support')],
      [Markup.button.callback('📜 Правила', 'rules')],
      [Markup.button.callback('💰 Продать биткойн', 'sell_btc')],
      [Markup.button.url('📰 Новостной канал', newsChannel || 'https://t.me/')],
      [Markup.button.url('⭐️ Отзывы', 'https://t.me/review413n_obmen')],
    ];
    return Markup.inlineKeyboard(rows);
  }
}


