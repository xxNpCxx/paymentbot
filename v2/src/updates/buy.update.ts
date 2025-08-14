import { Ctx, Hears, Update } from 'nestjs-telegraf';
import { DealsService } from '../deals/deals.service';

@Update()
export class BuyUpdate {
  constructor(private readonly deals: DealsService) {}

  @Hears(/^Купить (BTC|LTC)$/)
  async startBuy(@Ctx() ctx: any) {
    const currency = ctx.match[1];
    const userId = Number(ctx.from.id);
    const deal = await this.deals.createDeal(userId, currency, 0, 0, '');
    await this.deals.setDealExpiration(deal.id, 15);
    await ctx.reply(`Создана заявка #${deal.id} на покупку ${currency}. Ожидайте инструкций.`);
  }
}


