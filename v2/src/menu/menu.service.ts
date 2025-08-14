import { Injectable } from '@nestjs/common';
import { KeyboardsService } from '../keyboards/keyboards.service';

@Injectable()
export class MenuService {
  constructor(private readonly kb: KeyboardsService) {}

  async sendMainMenu(ctx: any) {
    await ctx.reply('🏠 Главное меню', this.kb.mainReply(true));
  }
}


