import { Injectable } from '@nestjs/common';
import { KeyboardsService } from '../keyboards/keyboards.service';
import { SettingsService } from '../settings/settings.service';

interface TelegramContext {
  from?: {
    id: number;
  };
  reply: (text: string, options?: { reply_markup?: unknown }) => Promise<void>;
}

@Injectable()
export class MenuService {
  constructor(private readonly _kb: KeyboardsService, private readonly _settings: SettingsService) {}

  async sendMainMenu(ctx: TelegramContext): Promise<void> {
    const userId = String(ctx.from?.id);
    const isOwner = await this._settings.checkRole(userId, 'owner');
    const isAdmin = await this._settings.checkRole(userId, 'admin');
    const isOperator = (await this._settings.checkRole(userId, 'operator')) || isAdmin || isOwner;
    await ctx.reply('🏠 Главное меню', this._kb.mainReply(isOperator, isAdmin));
    await ctx.reply('Действия:', { reply_markup: this._kb.mainInline().reply_markup });
  }
}


