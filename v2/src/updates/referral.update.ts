import { Ctx, Hears, Update, Action, Command } from 'nestjs-telegraf';
import { ReferralEarningsService } from '../referral-earnings/referral-earnings.service';
import { SettingsService } from '../settings/settings.service';
import { ReferralsService } from '../referrals/referrals.service';
import { MultiLevelReferralsService } from '../referrals/multi-level-referrals.service';
import { WithdrawalRequestsService } from '../referrals/withdrawal-requests.service';

@Update()
export class ReferralUpdate {
  constructor(
    private readonly earnings: ReferralEarningsService,
    private readonly settings: SettingsService,
    private readonly referrals: ReferralsService,
    private readonly multiLevelReferrals: MultiLevelReferralsService,
    private readonly withdrawalRequests: WithdrawalRequestsService,
  ) {}

  @Hears('👥 Рефферальная система')
  async onReferral(@Ctx() ctx: any) {
    const userId = Number(ctx.from.id);
    const stats = await this.earnings.getReferralEarningsStats(userId);
    const levelStats = await this.multiLevelReferrals.getReferralLevelStats(userId);
    const earningsByLevel = await this.earnings.getReferralEarningsByLevel(userId);
    const link = this.referrals.getReferralLink(process.env.BOT_USERNAME || '', userId);
    
    let message = `👥 Реферальная система\n\n`;
    message += `Ваша пригласительная ссылка:\n${link}\n\n`;
    
    message += `📊 Статистика по уровням:\n`;
    message += `• 1️⃣ Уровень: ${levelStats.find(s => s.level === 1)?.referral_count || 0} рефералов (${earningsByLevel.level1.count} сделок)\n`;
    message += `• 2️⃣ Уровень: ${levelStats.find(s => s.level === 2)?.referral_count || 0} рефералов (${earningsByLevel.level2.count} сделок)\n`;
    message += `• 3️⃣ Уровень: ${levelStats.find(s => s.level === 3)?.referral_count || 0} рефералов (${earningsByLevel.level3.count} сделок)\n\n`;
    
    message += `💰 Общая статистика:\n`;
    message += `• Всего начислений: ${stats?.total_earnings || 0}\n`;
    message += `• Ожидает: ${Number(stats?.pending_amount || 0).toFixed(2)} RUB\n`;
    message += `• Выплачено: ${Number(stats?.paid_amount || 0).toFixed(2)} RUB\n\n`;
    
    message += `💡 Выберите действие:`;

    await ctx.reply(message, {
      reply_markup: {
        inline_keyboard: [
          [
            { text: '📊 Детальная статистика', callback_data: 'referral_detailed_stats' },
            { text: '💰 Заявка на вывод', callback_data: 'withdrawal_request' }
          ],
          [
            { text: '👥 Мои рефералы', callback_data: 'my_referrals_list' },
            { text: '📈 Заработки по уровням', callback_data: 'earnings_by_level' }
          ]
        ]
      }
    });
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

  @Action('withdrawal_request')
  async onWithdrawalRequest(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    const userId = Number(ctx.from.id);
    
    try {
      const availableBalance = await this.withdrawalRequests.getUserAvailableBalance(userId);
      
      if (availableBalance < 10000) {
        await ctx.reply(
          `❌ Недостаточно средств для вывода\n\n` +
          `Минимальная сумма вывода: 10,000 RUB\n` +
          `Доступно для вывода: ${availableBalance.toLocaleString()} RUB\n\n` +
          `Продолжайте привлекать рефералов для заработка!`
        );
        return;
      }

      await ctx.reply(
        `💰 Заявка на вывод реферальных средств\n\n` +
        `Доступно для вывода: ${availableBalance.toLocaleString()} RUB\n` +
        `Минимальная сумма: 10,000 RUB\n\n` +
        `Нажмите кнопку ниже для создания заявки:`,
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: '📝 Создать заявку', callback_data: 'start_withdrawal_scene' }],
              [{ text: '❌ Отмена', callback_data: 'cancel_withdrawal' }]
            ]
          }
        }
      );
    } catch (err) {
      console.error('[referral] Withdrawal request error:', err);
      await ctx.reply('❌ Произошла ошибка при проверке баланса');
    }
  }

  @Action('start_withdrawal_scene')
  async onStartWithdrawalScene(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    await ctx.scene.enter('withdrawal-request');
  }

  @Action('referral_detailed_stats')
  async onReferralDetailedStats(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    const userId = Number(ctx.from.id);
    
    try {
      const [structure, earningsByLevel] = await Promise.all([
        this.multiLevelReferrals.getReferralStructure(userId),
        this.earnings.getReferralEarningsByLevel(userId)
      ]);

      let message = `📊 Детальная статистика рефералов\n\n`;
      
      message += `💰 Заработки по уровням:\n`;
      message += `• 1️⃣ Уровень: ${earningsByLevel.level1.count} сделок, ${earningsByLevel.level1.amount.toFixed(2)} RUB\n`;
      message += `• 2️⃣ Уровень: ${earningsByLevel.level2.count} сделок, ${earningsByLevel.level2.amount.toFixed(2)} RUB\n`;
      message += `• 3️⃣ Уровень: ${earningsByLevel.level3.count} сделок, ${earningsByLevel.level3.amount.toFixed(2)} RUB\n\n`;
      
      if (structure.length > 0) {
        message += `👥 Ваши рефералы:\n`;
        structure.forEach((ref, index) => {
          const daysAgo = Math.floor((Date.now() - new Date(ref.referral_date).getTime()) / (1000 * 60 * 60 * 24));
          message += `${index + 1}. @${ref.referred_username || 'Не указан'} (${ref.referred_first_name})\n`;
          message += `   📅 ${daysAgo} дн. назад | Уровень ${ref.level}\n`;
        });
      } else {
        message += `👥 У вас пока нет рефералов\n`;
        message += `Поделитесь своей ссылкой с друзьями!\n`;
      }

      await ctx.reply(message, {
        reply_markup: {
          inline_keyboard: [
            [{ text: '⬅️ Назад', callback_data: 'back_to_referral' }]
          ]
        }
      });
    } catch (err) {
      console.error('[referral] Detailed stats error:', err);
      await ctx.reply('❌ Произошла ошибка при загрузке статистики');
    }
  }

  @Action('my_referrals_list')
  async onMyReferralsList(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    const userId = Number(ctx.from.id);
    
    try {
      const referralsByLevel = await this.multiLevelReferrals.getAllReferralsByLevel(userId);
      
      let message = `👥 Список ваших рефералов\n\n`;
      
      for (let level = 1; level <= 3; level++) {
        const referrals = referralsByLevel.get(level) || [];
        message += `${level === 1 ? '1️⃣' : level === 2 ? '2️⃣' : '3️⃣'} Уровень ${level}: ${referrals.length} рефералов\n`;
        
        if (referrals.length > 0) {
          // Получаем информацию о первых 5 рефералах для каждого уровня
          const referralInfo = await Promise.all(
            referrals.slice(0, 5).map(async (refId) => {
              // TODO: Получить информацию о пользователе
              return `   • ID: ${refId}`;
            })
          );
          
          referralInfo.forEach(info => {
            message += `${info}\n`;
          });
          
          if (referrals.length > 5) {
            message += `   ... и еще ${referrals.length - 5} рефералов\n`;
          }
        }
        message += '\n';
      }

      await ctx.reply(message, {
        reply_markup: {
          inline_keyboard: [
            [{ text: '⬅️ Назад', callback_data: 'back_to_referral' }]
          ]
        }
      });
    } catch (err) {
      console.error('[referral] Referrals list error:', err);
      await ctx.reply('❌ Произошла ошибка при загрузке списка рефералов');
    }
  }

  @Action('earnings_by_level')
  async onEarningsByLevel(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    const userId = Number(ctx.from.id);
    
    try {
      const earningsByLevel = await this.earnings.getReferralEarningsByLevel(userId);
      
      let message = `📈 Заработки по уровням рефералов\n\n`;
      
      message += `1️⃣ Первый уровень:\n`;
      message += `   • Сделок: ${earningsByLevel.level1.count}\n`;
      message += `   • Общая сумма: ${earningsByLevel.level1.amount.toFixed(2)} RUB\n`;
      message += `   • Ожидает выплаты: ${earningsByLevel.level1.pending.toFixed(2)} RUB\n\n`;
      
      message += `2️⃣ Второй уровень:\n`;
      message += `   • Сделок: ${earningsByLevel.level2.count}\n`;
      message += `   • Общая сумма: ${earningsByLevel.level2.amount.toFixed(2)} RUB\n`;
      message += `   • Ожидает выплаты: ${earningsByLevel.level2.pending.toFixed(2)} RUB\n\n`;
      
      message += `3️⃣ Третий уровень:\n`;
      message += `   • Сделок: ${earningsByLevel.level3.count}\n`;
      message += `   • Общая сумма: ${earningsByLevel.level3.amount.toFixed(2)} RUB\n`;
      message += `   • Ожидает выплаты: ${earningsByLevel.level3.pending.toFixed(2)} RUB\n\n`;
      
      const totalEarnings = earningsByLevel.level1.amount + earningsByLevel.level2.amount + earningsByLevel.level3.amount;
      const totalPending = earningsByLevel.level1.pending + earningsByLevel.level2.pending + earningsByLevel.level3.pending;
      
      message += `💰 Итого:\n`;
      message += `   • Общий заработок: ${totalEarnings.toFixed(2)} RUB\n`;
      message += `   • Ожидает выплаты: ${totalPending.toFixed(2)} RUB`;

      await ctx.reply(message, {
        reply_markup: {
          inline_keyboard: [
            [{ text: '⬅️ Назад', callback_data: 'back_to_referral' }]
          ]
        }
      });
    } catch (err) {
      console.error('[referral] Earnings by level error:', err);
      await ctx.reply('❌ Произошла ошибка при загрузке заработков по уровням');
    }
  }

  @Action('back_to_referral')
  async onBackToReferral(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    return this.onReferral(ctx);
  }

  @Action('cancel_withdrawal')
  async onCancelWithdrawal(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    await ctx.reply('❌ Создание заявки отменено');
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


