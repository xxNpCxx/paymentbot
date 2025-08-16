import { Action, Ctx, Hears, Update } from 'nestjs-telegraf';
import { DealsService, DealStatus } from '../deals/deals.service';
import { PricingService } from '../pricing/pricing.service';
import { SettingsService } from '../settings/settings.service';
import { KeyboardsService } from '../keyboards/keyboards.service';
import { MenuService } from '../menu/menu.service';

@Update()
export class BuyUpdate {
  constructor(
    private readonly deals: DealsService,
    private readonly pricing: PricingService,
    private readonly settings: SettingsService,
    private readonly kb: KeyboardsService,
    private readonly menu: MenuService,
  ) {}

  @Action(/^buy_(BTC|LTC)$/)
  async startBuyAction(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    const currency = ctx.match[1];
    return this.startBuyWithCurrency(ctx, currency);
  }

  @Hears(/^Купить (BTC|LTC)$/)
  async startBuy(@Ctx() ctx: any) {
    const currency = ctx.match[1];
    return this.startBuyWithCurrency(ctx, currency);
  }

  private async startBuyWithCurrency(ctx: any, currency: string) {
    const userId = Number(ctx.from.id);
    ctx.session.buy = { step: 'amount', currency };
    
    // Отправляем картинку начала обмена
    await this.menu.sendExchangeStartImage(ctx, currency);
    
    // Отправляем текстовое сообщение с инструкциями
    await ctx.reply(`Укажите сумму в ${currency} или в RUB (например: 0.001 или 5000).`, this.kb.mainReply(false));
  }

  @Hears(/^[0-9]+([\.,][0-9]+)?(\s*RUB)?$/)
  async amountInput(@Ctx() ctx: any) {
    console.log('[buy] amountInput text:', ctx.message?.text, 'user:', ctx.from?.id);
    if (!ctx.session?.buy || ctx.session.buy.step !== 'amount') return;
    const currency = ctx.session.buy.currency;
    const raw = String(ctx.message.text).trim();
    const isRub = /rub|руб/i.test(raw);
    const num = Number(raw.replace(/[^0-9.,]/g, '').replace(',', '.'));
    if (!isFinite(num) || num <= 0) return ctx.reply('Введите корректное число.');
    const priceUsdt = await this.pricing.getCryptoToUsdt(currency);
    const usdtRub = await this.pricing.getUsdtToRub();
    const commission = await this.settings.getCommissionPercent();
    const cryptoAmount = isRub ? Math.round((num / (priceUsdt * usdtRub)) * 1e8) / 1e8 : num;
    const fiatAmount = this.pricing.calcTotalRub(cryptoAmount, priceUsdt, usdtRub, commission);
    if (fiatAmount < 1500) return ctx.reply('Минимальная сумма покупки — 1500 RUB.', this.kb.mainReply(false));
    ctx.session.buy = { ...ctx.session.buy, step: 'wallet', cryptoAmount, fiatAmount };
    await ctx.reply(`Вы покупаете ${cryptoAmount} ${currency} на сумму ${fiatAmount} RUB.\nТеперь отправьте адрес кошелька ${currency}.`, this.kb.mainReply(false));
  }

  // Принимаем только "похожие на адрес" строки: без пробелов и длиной >=10
  @Hears(/^\S{10,}$/)
  async walletInput(@Ctx() ctx: any) {
    console.log('[buy] walletInput text:', ctx.message?.text, 'user:', ctx.from?.id);
    if (!ctx.session?.buy || ctx.session.buy.step !== 'wallet') return;
    // Если пользователь нажал системные кнопки или ввёл команду, не перехватываем
    const t = String(ctx.message.text || '');
    if (/^\//.test(t) || /Панель управления/i.test(t) || /Главное меню/i.test(t)) return;
    const currency = ctx.session.buy.currency as string;
    const address = String(ctx.message.text).trim();
    // Простая валидация по валютам
    const ok = this.validateWallet(currency, address);
    if (!ok) return ctx.reply('Некорректный адрес кошелька. Введите ещё раз.');
    const userId = Number(ctx.from.id);
    const { cryptoAmount, fiatAmount } = ctx.session.buy;
    const deal = await this.deals.createDeal(userId, currency, cryptoAmount, fiatAmount, address);
    await this.deals.setDealExpiration(deal.id, 15);
    // Назначаем первого доступного оператора и оповещаем его
    try {
      const operatorIds = await this.settings.getOperatorIds();
      const operatorId = operatorIds.length ? Number(operatorIds[0]) : null;
      if (operatorId) {
        await this.deals.updateDealStatus(deal.id, DealStatus.NEW, { operator_id: operatorId });
        try {
          await ctx.telegram.sendMessage(
            operatorId,
            `🆕 Новая заявка #${deal.id}\nВалюта: ${currency}\nСумма: ${cryptoAmount} ${currency}\nRUB: ${fiatAmount}\nКошелёк: ${address}`,
            {
              reply_markup: {
                inline_keyboard: [
                  [{ text: '📝 Инструкции', callback_data: `deal_send_instructions_${deal.id}` }],
                  [{ text: '✉️ Ответить', callback_data: `reply_deal_${deal.id}` }],
                  [{ text: '❌ Отменить', callback_data: `deal_operator_cancel_${deal.id}` }],
                ],
              },
            },
          );
        } catch {}
      }
    } catch {}
    ctx.session.buy = undefined;
    await ctx.reply(
      `✅ Заявка #${deal.id} создана. Ожидайте инструкции от оператора.\nСумма: ${fiatAmount} RUB\nКошелёк: ${address}`,
      {
        reply_markup: {
          inline_keyboard: [
            [{ text: '💰 Мои сделки', callback_data: 'user_deals_panel' }],
            [{ text: '🏠 Главное меню', callback_data: 'main_menu' }],
          ],
        },
      },
    );
  }

  private validateWallet(currency: string, address: string): boolean {
    const a = address.trim();
    switch (currency.toUpperCase()) {
      case 'BTC':
        return /^([13][a-km-zA-HJ-NP-Z1-9]{25,34}|bc1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{39,59})$/.test(a);
      case 'LTC':
        return /^([LM3][a-km-zA-HJ-NP-Z1-9]{26,33}|ltc1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{39,59})$/.test(a);
      default:
        return false;
    }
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


