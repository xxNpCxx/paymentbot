import { Ctx, Hears, Update, Action, Command } from 'nestjs-telegraf';
import { ReferralEarningsService } from '../referral-earnings/referral-earnings.service';
import { SettingsService } from '../settings/settings.service';
import { ReferralsService } from '../referrals/referrals.service';

@Update()
export class ReferralUpdate {
  constructor(
    private readonly earnings: ReferralEarningsService,
    private readonly settings: SettingsService,
    private readonly referrals: ReferralsService,
  ) {}

  @Hears('👥 Рефферальная система')
  async onReferral(@Ctx() ctx: any) {
    const userId = Number(ctx.from.id);
    const stats = await this.earnings.getReferralEarningsStats(userId);
    const link = this.referrals.getReferralLink(process.env.BOT_USERNAME || '', userId);
    await ctx.reply(
      `👥 Реферальная система\n\n` +
        `Ваша пригласительная ссылка:\n${link}\n\n` +
        `Всего начислений: ${stats?.total_earnings || 0}\n` +
        `Ожидает: ${Number(stats?.pending_amount || 0).toFixed(2)} RUB\n` +
        `Выплачено: ${Number(stats?.paid_amount || 0).toFixed(2)} RUB`,
    );
  }

  @Action('referral_system')
  async onReferralAction(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    return this.onReferral(ctx);
  }

  @Command('my_referrals')
  async onMyReferralsCmd(@Ctx() ctx: any) {
    return this.onReferral(ctx);
  }

  @Command('my_earnings')
  async onMyEarningsCmd(@Ctx() ctx: any) {
    const userId = Number(ctx.from.id);
    const stats = await this.earnings.getReferralEarningsStats(userId);
    await ctx.reply(
      `💰 Ваши реферальные начисления:\n\n` +
        `• Всего: ${stats?.total_earnings || 0}\n` +
        `• Ожидает: ${Number(stats?.pending_amount || 0).toFixed(2)} RUB\n` +
        `• Выплачено: ${Number(stats?.paid_amount || 0).toFixed(2)} RUB`,
    );
  }

  @Hears(/^pay_earning_(\d+)$/)
  async payEarning(@Ctx() ctx: any) {
    const userId = String(ctx.from.id);
    const isOwner = await this.settings.checkRole(userId, 'owner');
    const isAdmin = await this.settings.checkRole(userId, 'admin');
    const isOperator = (await this.settings.checkRole(userId, 'operator')) || isAdmin || isOwner;
    if (!isOperator) {
      await ctx.reply('❌ У вас нет прав оператора');
      return;
    }
    const earningId = Number(ctx.match[1]);
    try {
      const updated = await this.earnings.markEarningAsPaid(earningId, Number(userId));
      await ctx.reply(`✅ Реферальное начисление #${earningId} выплачено. Сумма: ${updated.commission_amount} ${updated.currency}`);
      try {
        await ctx.telegram.sendMessage(
          updated.referrer_id,
          `💰 Ваше реферальное начисление выплачено!\n\nСумма: ${updated.commission_amount} ${updated.currency}\nСделка: #${updated.deal_id}`,
        );
      } catch {}
    } catch (e: any) {
      await ctx.reply(`❌ Ошибка: ${e.message || 'не удалось выплатить'}`);
    }
  }

  // Обработка через команду /pay_earning_123
  @Command(/pay_earning_(\d+)/)
  async payEarningCmd(@Ctx() ctx: any) {
    // Проксируем в тот же обработчик
    const match = ctx.match as RegExpMatchArray | undefined;
    if (match) {
      (ctx as any).match = match;
      return this.payEarning(ctx);
    }
  }

  @Hears(/^pay_earnings_(\d+)$/)
  async payAll(@Ctx() ctx: any) {
    const userId = String(ctx.from.id);
    const isOwner = await this.settings.checkRole(userId, 'owner');
    const isAdmin = await this.settings.checkRole(userId, 'admin');
    const isOperator = (await this.settings.checkRole(userId, 'operator')) || isAdmin || isOwner;
    if (!isOperator) {
      await ctx.reply('❌ У вас нет прав оператора');
      return;
    }
    const refId = Number(ctx.match[1]);
    const { paidCount, totalAmount } = await this.earnings.payAllPendingForReferrer(refId);
    if (paidCount === 0) {
      await ctx.reply(`❌ У пользователя ${refId} нет невыплаченных начислений.`);
      return;
    }
    await ctx.reply(`✅ Выплачено ${paidCount} начислений на сумму ${totalAmount.toFixed(2)} RUB пользователю ${refId}.`);
    try {
      await ctx.telegram.sendMessage(
        refId,
        `💰 Все ваши реферальные начисления выплачены!\n\nСумма: ${totalAmount.toFixed(2)} RUB\nКоличество: ${paidCount}`,
      );
    } catch {}
  }

  @Command('withdraw_earnings')
  async withdrawCmd(@Ctx() ctx: any) {
    return this.requestWithdrawal(ctx, true);
  }

  @Action('request_withdrawal')
  async requestWithdrawalAction(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    return this.requestWithdrawal(ctx, false);
  }

  private async requestWithdrawal(ctx: any, replyOnError: boolean) {
    const userId = Number(ctx.from.id);
    const stats = await this.earnings.getReferralEarningsStats(userId);
    const pending = Number(stats?.pending_amount || 0);
    if (!pending || pending < 100) {
      const msg = '❌ Минимальная сумма для выплаты: 100 RUB';
      if (replyOnError) await ctx.reply(`${msg}\nВаш баланс: ${pending.toFixed(2)} RUB`);
      return;
    }
    const ops = await this.settings.getOperatorIds();
    const userDisplayName = ctx.from?.username ? `@${ctx.from.username}` : (ctx.from?.id ? `tg://user?id=${ctx.from.id}` : 'неизвестно');
    for (const op of ops) {
      try {
        await ctx.telegram.sendMessage(
          op,
          `💰 Запрос на выплату реферальных начислений!\n\nПользователь: ${userDisplayName}\nСумма к выплате: ${pending.toFixed(2)} RUB`,
        );
      } catch {}
    }
    await ctx.reply(`✅ Заявка на выплату ${pending.toFixed(2)} RUB отправлена оператору.\nОжидайте обработки в течение 24 часов.`);
  }
}


