import { Action, Ctx, Hears, Update } from 'nestjs-telegraf';
import { DealsService, DealStatus } from '../deals/deals.service';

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

  // Пользователь подтвердил оплату
  @Action('deal_user_paid')
  async onUserPaid(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    const userId = Number(ctx.from.id);
    const deal = await this.deals.getActiveDeal(userId);
    if (!deal) return ctx.reply('Активная сделка не найдена.');
    await this.deals.updateDealStatus(deal.id, DealStatus.USER_CONFIRM_PAYMENT);
    await ctx.reply(`✅ Вы подтвердили оплату по сделке #${deal.id}. Ожидайте проверки оператором.`);
    if (deal.operator_id) {
      try {
        await ctx.telegram.sendMessage(
          deal.operator_id,
          `💰 Пользователь ${userId} подтвердил оплату по сделке #${deal.id}. Проверьте и завершите или отмените.`,
        );
      } catch {}
    }
  }

  // Пользователь отменил сделку
  @Action('deal_user_cancel')
  async onUserCancel(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    const userId = Number(ctx.from.id);
    const deal = await this.deals.getActiveDeal(userId);
    if (!deal) return ctx.reply('Активная сделка не найдена.');
    await this.deals.cancelDeal(deal.id, 'user', 'Отмена пользователем');
    await ctx.reply(`❌ Вы отменили сделку #${deal.id}.`);
    if (deal.operator_id) {
      try {
        await ctx.telegram.sendMessage(deal.operator_id, `❌ Пользователь ${userId} отменил сделку #${deal.id}.`);
      } catch {}
    }
  }
}


