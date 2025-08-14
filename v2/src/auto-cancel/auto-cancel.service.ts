import { Injectable, OnModuleInit } from '@nestjs/common';
import { DealsService, DealStatus } from '../deals/deals.service';
import { Telegraf } from 'telegraf';
import { getBotToken } from 'nestjs-telegraf';
import { Inject } from '@nestjs/common';

@Injectable()
export class AutoCancelService implements OnModuleInit {
  constructor(
    private readonly deals: DealsService,
    @Inject(getBotToken()) private readonly bot: Telegraf,
  ) {}

  onModuleInit() {
    setTimeout(() => this.checkAndCancelExpiredDeals(), 60_000);
    setInterval(() => this.checkAndCancelExpiredDeals(), 5 * 60_000);
  }

  private async checkAndCancelExpiredDeals() {
    const expired = await this.deals.getExpiredDeals();
    for (const deal of expired) {
      try {
        await this.deals.cancelDeal(deal.id, 'system', 'Автоотмена: превышено время ожидания');
        await this.bot.telegram.sendMessage(
          deal.user_id,
          `⏰ Сделка #${deal.id} автоматически отменена.\n\nПричина: превышено время ожидания (15 минут). Если вы уже оплатили, обратитесь к оператору.`,
        );
        if (deal.operator_id) {
          await this.bot.telegram.sendMessage(
            deal.operator_id,
            `⏰ Сделка #${deal.id} автоматически отменена.\n\nПричина: превышено время ожидания (15 минут).\nПользователь: ${deal.user_id}`,
          );
        }
      } catch (e) {
        console.error('[auto-cancel] error', e);
      }
    }
  }
}


