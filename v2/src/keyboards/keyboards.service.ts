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
}


