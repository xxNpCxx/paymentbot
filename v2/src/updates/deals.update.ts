import { Action, Command, Ctx, Hears, Update } from 'nestjs-telegraf';
import { DealsService, DealStatus } from '../deals/deals.service';

@Update()
export class DealsUpdate {
  constructor(private readonly deals: DealsService) {}

  @Hears('💰 Мои сделки')
  async onMyDeals(@Ctx() ctx: any) {
    const userId = Number(ctx.from.id);
    const list = await this.deals.getUserDeals(userId, 10);
    if (!list.length) {
      await ctx.reply('Сделок пока нет.');
      return;
    }
    await ctx.reply(this.formatDeals(list), { disable_web_page_preview: true });
  }

  @Action('user_deals_panel')
  async onMyDealsAction(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    return this.onMyDeals(ctx);
  }

  @Command('my_deals')
  async onMyDealsCmd(@Ctx() ctx: any) {
    return this.onMyDeals(ctx);
  }

  private formatDeals(list: any[]) {
    const map: Record<string, string> = {
      [DealStatus.NEW]: 'Новая',
      [DealStatus.OPEN]: 'Открыта',
      [DealStatus.USER_CONFIRM_PAYMENT]: 'Ожидает подтверждения',
      [DealStatus.PENDING_CHECK]: 'На проверке',
      [DealStatus.SUCCESS]: '✅ Успешно',
      [DealStatus.OPERATOR_CANCEL_PAYMENT]: '❌ Отменена оператором',
      [DealStatus.USER_CANCEL_PAYMENT]: '❌ Отменена пользователем',
    } as any;
    return (
      `Ваши последние сделки:\n\n${ 
      list
        .map(
          (d) =>
            `#${d.id} • ${d.currency} • ${Number(d.fiat_amount).toFixed(2)} RUB • ${map[d.status] || d.status} • ${new Date(
              d.created_at,
            ).toLocaleString('ru-RU')}`,
        )
        .join('\n')}`
    );
  }
}


