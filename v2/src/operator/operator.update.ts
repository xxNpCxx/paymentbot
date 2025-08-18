import { Action, Command, Ctx, Hears, On, Update } from 'nestjs-telegraf';
import { SettingsService } from '../settings/settings.service';
import { KeyboardsService } from '../keyboards/keyboards.service';
import { Inject, Logger } from '@nestjs/common';
import { PG_POOL } from '../database/database.module';
import { DealsService, DealStatus } from '../deals/deals.service';
import { ReferralEarningsService } from '../referral-earnings/referral-earnings.service';
import { Pool } from 'pg';
import { MenuService } from '../menu/menu.service';

interface TelegramContext {
  from?: {
    id: number;
    username?: string;
  };
  message?: {
    text?: string;
  };
  callbackQuery?: {
    data?: string;
  };
  reply: (text: string, options?: { reply_markup?: unknown }) => Promise<void>;
  answerCbQuery: (text?: string) => Promise<void>;
  session: {
    blockingUser?: boolean;
    unblockingUser?: boolean;
    sendingInstructions?: boolean;
    dealId?: number;
  };
  telegram: {
    sendMessage: (chatId: number, text: string, options?: { reply_markup?: unknown }) => Promise<void>;
  };
  match?: string[];
}

@Update()
export class OperatorUpdate {
  private readonly logger = new Logger(OperatorUpdate.name);

  constructor(
    private readonly _settings: SettingsService,
    private readonly _kb: KeyboardsService,
    @Inject(PG_POOL) private readonly _pool: Pool,
    private readonly _deals: DealsService,
    private readonly _earnings: ReferralEarningsService,
    private readonly _menu: MenuService,
  ) {}

  private async isOperator(ctx: TelegramContext): Promise<boolean> {
    const userId = String(ctx.from?.id);
    const isOwner = await this._settings.checkRole(userId, 'owner');
    const isAdmin = await this._settings.checkRole(userId, 'admin');
    return (await this._settings.checkRole(userId, 'operator')) || isAdmin || isOwner;
  }

  @Hears(/^(?:👨‍💼\s*)?Панель управления$/i)
  async onPanel(@Ctx() ctx: TelegramContext): Promise<void> {
    this.logger.log('[operator] onPanel hears text:', ctx.message?.text, 'from:', ctx.from?.id, ctx.from?.username);
    if (!(await this.isOperator(ctx))) {
      await ctx.reply('❌ У вас нет прав оператора');
      return;
    }
    await ctx.reply('👨‍💼 Панель управления', this._kb.mainReply(true));
    await ctx.reply('Выберите действие:', {
      reply_markup: {
        inline_keyboard: [
          [{ text: '📊 Статистика', callback_data: 'operator_stats' }],
          [{ text: '💰 Сделки', callback_data: 'operator_deals' }],
          [{ text: '👥 Пользователи', callback_data: 'operator_users' }],
          [{ text: '💸 Реферальные выплаты', callback_data: 'operator_earnings' }],
          [{ text: '🔒 Блокировка пользователя', callback_data: 'operator_block' }],
          [{ text: '🔓 Разблокировка пользователя', callback_data: 'operator_unblock' }],
        ],
      },
    });
  }

  // Дополнительные триггеры открытия панели
  @Action('operator_panel')
  async onPanelAction(@Ctx() ctx: TelegramContext): Promise<void> {
    this.logger.log('[operator] onPanel action:', ctx.callbackQuery?.data, 'from:', ctx.from?.id);
    await ctx.answerCbQuery();
    return this.onPanel(ctx);
  }

  @Command('operator')
  async onPanelCommand(@Ctx() ctx: TelegramContext): Promise<void> {
    this.logger.log('[operator] onPanel command /operator from:', ctx.from?.id);
    return this.onPanel(ctx);
  }

  @Hears(/панель\s*управ/i)
  async onPanelRegex(@Ctx() ctx: TelegramContext): Promise<void> {
    this.logger.log('[operator] onPanel regex text:', ctx.message?.text);
    return this.onPanel(ctx);
  }

  // Последний барьер: если кто-то ещё обрабатывает, явно перехватим кнопку
  @On('text')
  async onAnyText(@Ctx() ctx: TelegramContext): Promise<void> {
    const txt = String(ctx.message?.text || '');
    if (/Панель управления/i.test(txt)) {
      return this.onPanel(ctx);
    }
  }

  // --- Статистика ---
  @Action('operator_stats')
  async stats(@Ctx() ctx: TelegramContext): Promise<void> {
    if (!(await this.isOperator(ctx))) return ctx.answerCbQuery('Нет прав');
    const client = await this._pool.connect();
    try {
      const userCount = await client.query('SELECT COUNT(*) FROM users');
      const newUsersToday = await client.query('SELECT COUNT(*) FROM users WHERE first_seen >= CURRENT_DATE');
      const transactionCount = await client.query('SELECT COUNT(*) FROM transactions');
      const blockedUsers = await client.query('SELECT COUNT(*) FROM users WHERE is_blocked = true');
      const dealsStats = await this._deals.getDealsStats();
      await ctx.answerCbQuery();
      await ctx.reply(
        `📊 Статистика:\n\n` +
          `👥 Пользователи: ${userCount.rows[0].count}\n` +
          `🆕 Новых сегодня: ${newUsersToday.rows[0].count}\n` +
          `💳 Транзакций: ${transactionCount.rows[0].count}\n` +
          `🚫 Заблокированных: ${blockedUsers.rows[0].count}\n\n` +
          `💰 Сделки:\n` +
          `📈 Всего: ${dealsStats.total_deals}\n` +
          `✅ Завершённых: ${dealsStats.completed_deals}\n` +
          `❌ Отменённых: ${dealsStats.cancelled_deals}\n` +
          `🔄 Активных: ${dealsStats.active_deals}\n` +
          `💵 Объём: ${dealsStats.total_volume || 0} RUB`,
      );
    } finally {
      client.release();
    }
  }

  // --- Пользователи (последние 10) ---
  @Action('operator_users')
  async users(@Ctx() ctx: TelegramContext): Promise<void> {
    if (!(await this.isOperator(ctx))) return ctx.answerCbQuery('Нет прав');
    const client = await this._pool.connect();
    try {
      const users = await client.query(
        'SELECT telegram_id, username, first_name, first_seen, is_blocked FROM users ORDER BY first_seen DESC LIMIT 10',
      );
      let text = '👥 Последние 10 пользователей:\n\n';
      users.rows.forEach((u: { is_blocked: boolean; username?: string; telegram_id: number; first_name?: string; first_seen: string }, i: number) => {
        text += `${i + 1}. ${u.is_blocked ? '🚫' : '✅'} @${u.username || '-'} (ID: ${u.telegram_id})\n   ${
          u.first_name || ''
        } | ${new Date(u.first_seen).toLocaleDateString('ru-RU')}\n`;
      });
      await ctx.answerCbQuery();
      await ctx.reply(text);
    } finally {
      client.release();
    }
  }

  // --- Блокировка/разблокировка ---
  @Action('operator_block')
  async askBlock(@Ctx() ctx: TelegramContext): Promise<void> {
    if (!(await this.isOperator(ctx))) return ctx.answerCbQuery('Нет прав');
    ctx.session.blockingUser = true;
    await ctx.answerCbQuery();
    await ctx.reply('🔒 Введите ID пользователя для блокировки:');
  }

  @Action('operator_unblock')
  async askUnblock(@Ctx() ctx: TelegramContext): Promise<void> {
    if (!(await this.isOperator(ctx))) return ctx.answerCbQuery('Нет прав');
    ctx.session.unblockingUser = true;
    await ctx.answerCbQuery();
    await ctx.reply('🔓 Введите ID пользователя для разблокировки:');
  }

  @On('text')
  async onText(@Ctx() ctx: TelegramContext): Promise<void> {
    if (!(await this.isOperator(ctx))) return; // не шумим обычным пользователям
    const text = ctx.message?.text?.trim();
    if (!text) return;
    
    // Блокировка
    if (ctx.session.blockingUser) {
      const id = Number(text);
      if (Number.isNaN(id)) return ctx.reply('❌ Неверный ID, попробуйте снова.');
      await this._pool.query('UPDATE users SET is_blocked = true WHERE telegram_id = $1', [id]);
      ctx.session.blockingUser = false;
      return ctx.reply(`✅ Пользователь ${id} заблокирован`);
    }
    // Разблокировка
    if (ctx.session.unblockingUser) {
      const id = Number(text);
      if (Number.isNaN(id)) return ctx.reply('❌ Неверный ID, попробуйте снова.');
      await this._pool.query('UPDATE users SET is_blocked = false WHERE telegram_id = $1', [id]);
      ctx.session.unblockingUser = false;
      return ctx.reply(`✅ Пользователь ${id} разблокирован`);
    }

    // Режим ввода инструкций
    if (ctx.session.sendingInstructions && ctx.session.dealId) {
      const dealId = Number(ctx.session.dealId);
      await this._deals.updateDealStatus(dealId, DealStatus.OPEN, {
        operator_id: Number(ctx.from?.id),
        payment_instructions: text,
      });
      const deal = await this._deals.getDeal(dealId);
      if (deal) {
        await ctx.telegram.sendMessage(
          deal.user_id,
          `📝 Инструкции по оплате для сделки #${dealId}:\n\n${text}\n\n` +
            `💰 Сумма к оплате: ${deal.fiat_amount} RUB\n` +
            `💎 Вы получите: ${deal.crypto_amount} ${deal.currency}`,
          {
            reply_markup: {
              inline_keyboard: [
                [{ text: '✅ Я оплатил', callback_data: `user_confirm_payment_${dealId}` }],
                [{ text: '❌ Отменить', callback_data: `user_cancel_payment_${dealId}` }],
              ],
            },
          },
        );
        ctx.session.sendingInstructions = false;
        ctx.session.dealId = undefined;
        await ctx.reply('✅ Инструкции отправлены пользователю');
      }
    }
  }

  // --- Сделки оператора ---
  @Action(/^operator_deals(_page_(\d+))?$/)
  async operatorDeals(@Ctx() ctx: TelegramContext): Promise<void> {
    if (!(await this.isOperator(ctx))) return ctx.answerCbQuery('Нет прав');
    const operatorId = Number(ctx.from?.id);
    const page = ctx.match?.[2] ? Number(ctx.match[2]) : 1;
    const limit = 5;
    const offset = (page - 1) * limit;

    const deals = await this._deals.getOperatorDeals(operatorId);
    const paginatedDeals = deals.slice(offset, offset + limit);
    const totalPages = Math.ceil(deals.length / limit);

    let text = `💰 Ваши сделки (страница ${page}/${totalPages}):\n\n`;
    if (paginatedDeals.length === 0) {
      text += 'Нет сделок';
    } else {
      paginatedDeals.forEach((deal) => {
        const statusEmoji = {
          [DealStatus.NEW]: '🆕',
          [DealStatus.OPEN]: '📝',
          [DealStatus.USER_CONFIRM_PAYMENT]: '⏳',
          [DealStatus.SUCCESS]: '✅',
          [DealStatus.OPERATOR_CANCEL_PAYMENT]: '❌',
          [DealStatus.USER_CANCEL_PAYMENT]: '❌',
          [DealStatus.PENDING_CHECK]: '🔍',
        }[deal.status] || '❓';
        text += `${statusEmoji} #${deal.id} | ${deal.fiat_amount} RUB → ${deal.crypto_amount} ${deal.currency}\n`;
      });
    }

    const keyboard = [];
    if (page > 1) {
      keyboard.push([{ text: '⬅️ Назад', callback_data: `operator_deals_page_${page - 1}` }]);
    }
    if (page < totalPages) {
      keyboard.push([{ text: 'Вперёд ➡️', callback_data: `operator_deals_page_${page + 1}` }]);
    }

    await ctx.answerCbQuery();
    await ctx.reply(text, {
      reply_markup: {
        inline_keyboard: keyboard,
      },
    });
  }

  @Action(/^reply_deal_(\d+)$/)
  async replyDeal(@Ctx() ctx: TelegramContext): Promise<void> {
    if (!(await this.isOperator(ctx))) return ctx.answerCbQuery('Нет прав');
    const dealId = ctx.match?.[1];
    if (!dealId) return;
    
    ctx.session.sendingInstructions = true;
    ctx.session.dealId = Number(dealId);
    await ctx.answerCbQuery();
    await ctx.reply(`📝 Введите инструкции по оплате для сделки #${dealId}:`);
  }

  @Action(/^deal_send_instructions_(\d+)$/)
  async sendInstructionsAsk(@Ctx() ctx: TelegramContext): Promise<void> {
    if (!(await this.isOperator(ctx))) return ctx.answerCbQuery('Нет прав');
    const dealId = Number(ctx.match?.[1]);
    if (!dealId) return;
    
    ctx.session.sendingInstructions = true;
    ctx.session.dealId = dealId;
    await ctx.answerCbQuery();
    await ctx.reply(`📝 Введите инструкции по оплате для сделки #${dealId}:`);
  }

  @Action(/^deal_complete_(\d+)$/)
  async completeDealAsk(@Ctx() ctx: TelegramContext): Promise<void> {
    if (!(await this.isOperator(ctx))) return ctx.answerCbQuery('Нет прав');
    const dealId = Number(ctx.match?.[1]);
    if (!dealId) return;
    
    await ctx.answerCbQuery();
    await ctx.reply(`✅ Подтвердите завершение сделки #${dealId}`, {
      reply_markup: {
        inline_keyboard: [
          [{ text: '✅ Да, завершить', callback_data: `deal_complete_confirm_${dealId}` }],
          [{ text: '❌ Отмена', callback_data: 'operator_deals' }],
        ],
      },
    });
  }

  @Action(/^deal_complete_confirm_(\d+)$/)
  async completeDealConfirm(@Ctx() ctx: TelegramContext): Promise<void> {
    if (!(await this.isOperator(ctx))) return ctx.answerCbQuery('Нет прав');
    const dealId = Number(ctx.match?.[1]);
    if (!dealId) return;
    
    try {
      // Получаем информацию о сделке перед завершением
      const deal = await this._deals.getDeal(dealId);
      if (!deal) {
        await ctx.answerCbQuery('❌ Сделка не найдена');
        return;
      }

      // Завершаем сделку
      await this._deals.completeDeal(dealId);
      await ctx.answerCbQuery('✅ Сделка завершена');
      await ctx.reply(`✅ Сделка #${dealId} успешно завершена!`);

      // Отправляем картинку завершения обмена пользователю
      try {
        await this._menu.sendExchangeCompleteImage(
          { from: { id: deal.user_id }, telegram: ctx.telegram } as any,
          deal.id,
          deal.currency,
          deal.crypto_amount,
          deal.transaction_url
        );
        console.log(`[Operator] Картинка завершения обмена отправлена пользователю ${deal.user_id} для сделки #${dealId}`);
      } catch (imageError) {
        console.error(`[Operator] Ошибка при отправке картинки завершения обмена пользователю ${deal.user_id}:`, imageError);
        // Отправляем текстовое сообщение как fallback
        try {
          await ctx.telegram.sendMessage(
            deal.user_id,
            `✅ ОБМЕН ЗАВЕРШЕН\n\nСделка #${deal.id} успешно завершена!\n\n💎 Валюта: ${deal.currency}\n💰 Сумма: ${deal.crypto_amount} ${deal.currency}\n\n🎉 Спасибо за использование нашего сервиса!`
          );
        } catch (messageError) {
          console.error(`[Operator] Не удалось отправить сообщение о завершении сделки пользователю ${deal.user_id}:`, messageError);
        }
      }
    } catch (error) {
      this.logger.error(`Error completing deal ${dealId}:`, error);
      await ctx.answerCbQuery('❌ Ошибка при завершении сделки');
    }
  }

  @Action(/^deal_view_(\d+)$/)
  async viewDeal(@Ctx() ctx: TelegramContext): Promise<void> {
    if (!(await this.isOperator(ctx))) return ctx.answerCbQuery('Нет прав');
    const dealId = Number(ctx.match?.[1]);
    if (!dealId) return;
    
    const deal = await this._deals.getDeal(dealId);
    if (!deal) {
      await ctx.answerCbQuery('❌ Сделка не найдена');
      return;
    }

    const statusText = {
      [DealStatus.NEW]: '🆕 Новая',
      [DealStatus.OPEN]: '📝 Открыта',
      [DealStatus.USER_CONFIRM_PAYMENT]: '⏳ Ожидает подтверждения',
      [DealStatus.SUCCESS]: '✅ Завершена',
      [DealStatus.OPERATOR_CANCEL_PAYMENT]: '❌ Отменена оператором',
      [DealStatus.USER_CANCEL_PAYMENT]: '❌ Отменена пользователем',
      [DealStatus.PENDING_CHECK]: '🔍 Проверяется',
    }[deal.status] || '❓ Неизвестно';

    const text = `📋 Сделка #${deal.id}\n\n` +
      `👤 Пользователь: ${deal.user_id}\n` +
      `💰 Сумма: ${deal.fiat_amount} RUB\n` +
      `💎 Криптовалюта: ${deal.crypto_amount} ${deal.currency}\n` +
      `📝 Статус: ${statusText}\n` +
      `📅 Создана: ${new Date(deal.created_at).toLocaleDateString('ru-RU')}`;

    const keyboard = [];
    if (deal.status === DealStatus.NEW) {
      keyboard.push([{ text: '📝 Отправить инструкции', callback_data: `deal_send_instructions_${dealId}` }]);
    }
    if (deal.status === DealStatus.USER_CONFIRM_PAYMENT) {
      keyboard.push([{ text: '✅ Завершить', callback_data: `deal_complete_${dealId}` }]);
    }
    keyboard.push([{ text: '❌ Отменить', callback_data: `deal_operator_cancel_${dealId}` }]);
    keyboard.push([{ text: '⬅️ Назад', callback_data: 'operator_deals' }]);

    await ctx.answerCbQuery();
    await ctx.reply(text, {
      reply_markup: {
        inline_keyboard: keyboard,
      },
    });
  }

  @Action(/^deal_operator_cancel_(\d+)$/)
  async cancelDeal(@Ctx() ctx: TelegramContext): Promise<void> {
    if (!(await this.isOperator(ctx))) return ctx.answerCbQuery('Нет прав');
    const dealId = Number(ctx.match?.[1]);
    if (!dealId) return;
    
    try {
      await this._deals.cancelDeal(dealId, 'operator', 'Отменено оператором');
      await ctx.answerCbQuery('✅ Сделка отменена');
      await ctx.reply(`✅ Сделка #${dealId} отменена`);
    } catch (error) {
      this.logger.error(`Error cancelling deal ${dealId}:`, error);
      await ctx.answerCbQuery('❌ Ошибка при отмене сделки');
    }
  }

  // Реферальные выплаты список
  @Action('operator_earnings')
  async operatorEarnings(@Ctx() ctx: TelegramContext): Promise<void> {
    if (!(await this.isOperator(ctx))) return ctx.answerCbQuery('Нет прав');
    const list = await this._earnings.getPendingEarnings(20);
    let text = '💸 Реферальные выплаты (ожидающие):\n\n';
    if (list.length === 0) {
      text += 'Нет ожидающих выплат';
    } else {
      list.forEach((earning: { amount: number; id: number; referrer_id: number }) => {
        text += `💰 ${earning.amount} RUB | ID: ${earning.id} | Реферер: ${earning.referrer_id}\n`;
      });
    }
    await ctx.answerCbQuery();
    await ctx.reply(text);
  }

  @Action(/^user_confirm_payment_(\d+)$/)
  async onUserConfirmPayment(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    const dealId = ctx.match[1];
    await ctx.reply(`✅ Пользователь подтвердил оплату сделки ${dealId}`);
  }

  @Action(/^user_cancel_payment_(\d+)$/)
  async onUserCancelPayment(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    const dealId = ctx.match[1];
    await ctx.reply(`❌ Пользователь отменил оплату сделки ${dealId}`);
  }

  @Action(/^deal_complete_confirm_(\d+)$/)
  async onDealCompleteConfirm(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    const dealId = ctx.match[1];
    await ctx.reply(`✅ Подтверждение завершения сделки ${dealId}`);
  }

  @Action(/^deal_send_instructions_(\d+)$/)
  async onDealSendInstructions(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    const dealId = ctx.match[1];
    await ctx.reply(`📝 Отправка инструкций для сделки ${dealId}`);
  }

  @Action(/^deal_complete_(\d+)$/)
  async onDealComplete(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    const dealId = ctx.match[1];
    await ctx.reply(`✅ Завершение сделки ${dealId}`);
  }

  @Action(/^deal_operator_cancel_(\d+)$/)
  async onDealOperatorCancel(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    const dealId = ctx.match[1];
    await ctx.reply(`❌ Оператор отменил сделку ${dealId}`);
  }

  @Action(/^view_request_(\d+)$/)
  async onViewRequest(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    const requestId = ctx.match[1];
    await ctx.reply(`📋 Просмотр заявки ${requestId}`);
  }
}


