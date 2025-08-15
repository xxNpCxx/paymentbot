import { Injectable } from '@nestjs/common';
import { KeyboardsService } from '../keyboards/keyboards.service';
import { SettingsService } from '../settings/settings.service';

@Injectable()
export class MenuService {
  constructor(private readonly kb: KeyboardsService, private readonly settings: SettingsService) {}

  async sendMainMenu(ctx: any) {
    const userId = String(ctx.from?.id);
    const isOwner = await this.settings.checkRole(userId, 'owner');
    const isAdmin = await this.settings.checkRole(userId, 'admin');
    const isOperator = (await this.settings.checkRole(userId, 'operator')) || isAdmin || isOwner;
    await ctx.reply('🏠 Главное меню', this.kb.mainReply(isOperator, isAdmin));
    await ctx.reply('Действия:', { reply_markup: this.kb.mainInline().reply_markup });
    // Подсказка оператору о команде
    if (isOperator) {
      await ctx.reply('Для входа в панель также доступна команда /operator');
    }
  }
}


