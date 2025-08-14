import { Action, Ctx, Hears, Update } from 'nestjs-telegraf';
import { DealsService, DealStatus } from '../deals/deals.service';
import { PricingService } from '../pricing/pricing.service';
import { SettingsService } from '../settings/settings.service';

@Update()
export class BuyUpdate {
  constructor(
    private readonly deals: DealsService,
    private readonly pricing: PricingService,
    private readonly settings: SettingsService,
  ) {}

  @Hears(/^Купить (BTC|LTC)$/)
  async startBuy(@Ctx() ctx: any) {
    const currency = ctx.match[1];
    const userId = Number(ctx.from.id);
    // Простейший расчёт стоимости по рынку с комиссией
    const priceUsdt = await this.pricing.getCryptoToUsdt(currency);
    const usdtRub = await this.pricing.getUsdtToRub();
    const commission = await this.settings.getCommissionPercent();
    const cryptoAmount = 0.001; // заготовка под ввод суммы в будущей версии
    const fiatAmount = this.pricing.calcTotalRub(cryptoAmount, priceUsdt, usdtRub, commission);
    const deal = await this.deals.createDeal(userId, currency, cryptoAmount, fiatAmount, '');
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


