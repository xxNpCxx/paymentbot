import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { DealsService } from '../deals/deals.service';
import { Telegraf } from 'telegraf';
import { getBotToken } from 'nestjs-telegraf';
import { Inject } from '@nestjs/common';

@Injectable()
export class AutoCancelService implements OnModuleInit {
  private readonly logger = new Logger(AutoCancelService.name);

  constructor(
    private readonly deals: DealsService,
    @Inject(getBotToken()) private readonly bot: Telegraf,
  ) {}

  onModuleInit(): void {
    setTimeout(() => {
      this.checkAndCancelExpiredDeals().catch((error) => {
        this.logger.error('Error in setTimeout callback', error);
      });
    }, 60_000);
    setInterval(() => {
      this.checkAndCancelExpiredDeals().catch((error) => {
        this.logger.error('Error in setInterval callback', error);
      });
    }, 5 * 60_000);
  }

  private async checkAndCancelExpiredDeals(): Promise<void> {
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
        this.logger.error('[auto-cancel] error', e);
      }
    }
  }
}


