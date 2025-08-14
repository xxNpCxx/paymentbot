import { Ctx, Hears, Update } from 'nestjs-telegraf';
import { ReferralEarningsService } from '../referral-earnings/referral-earnings.service';
import { SettingsService } from '../settings/settings.service';

@Update()
export class ReferralUpdate {
  constructor(
    private readonly earnings: ReferralEarningsService,
    private readonly settings: SettingsService,
  ) {}

  @Hears('👥 Рефферальная система')
  async onReferral(@Ctx() ctx: any) {
    const userId = Number(ctx.from.id);
    const stats = await this.earnings.getReferralEarningsStats(userId);
    await ctx.reply(
      `👥 Реферальная система\n\n` +
        `Всего начислений: ${stats?.total_earnings || 0}\n` +
        `Ожидает: ${Number(stats?.pending_amount || 0).toFixed(2)} RUB\n` +
        `Выплачено: ${Number(stats?.paid_amount || 0).toFixed(2)} RUB`,
    );
  }
}


