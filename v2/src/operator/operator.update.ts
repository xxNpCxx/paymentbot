import { Action, Command, Ctx, Hears, On, Update } from 'nestjs-telegraf';
import { SettingsService } from '../settings/settings.service';
import { KeyboardsService } from '../keyboards/keyboards.service';
import { Inject } from '@nestjs/common';
import { PG_POOL } from '../database/database.module';
import { DealsService, DealStatus } from '../deals/deals.service';
import { ReferralEarningsService } from '../referral-earnings/referral-earnings.service';

@Update()
export class OperatorUpdate {
  constructor(
    private readonly settings: SettingsService,
    private readonly kb: KeyboardsService,
    @Inject(PG_POOL) private readonly pool: any,
    private readonly deals: DealsService,
    private readonly earnings: ReferralEarningsService,
  ) {}

  private async isOperator(ctx: any) {
    const userId = String(ctx.from?.id);
    const isOwner = await this.settings.checkRole(userId, 'owner');
    const isAdmin = await this.settings.checkRole(userId, 'admin');
    return (await this.settings.checkRole(userId, 'operator')) || isAdmin || isOwner;
  }

  @Hears(/^(?:👨‍💼\s*)?Панель управления$/i)
  async onPanel(@Ctx() ctx: any) {
    console.log('[operator] onPanel hears text:', ctx.message?.text, 'from:', ctx.from?.id, ctx.from?.username);
    if (!(await this.isOperator(ctx))) {
      await ctx.reply('❌ У вас нет прав оператора');
      return;
    }
    await ctx.reply('👨‍💼 Панель управления', this.kb.mainReply(true));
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
  async onPanelAction(@Ctx() ctx: any) {
    console.log('[operator] onPanel action:', ctx.callbackQuery?.data, 'from:', ctx.from?.id);
    await ctx.answerCbQuery();
    return this.onPanel(ctx);
  }

  @Command('operator')
  async onPanelCommand(@Ctx() ctx: any) {
    console.log('[operator] onPanel command /operator from:', ctx.from?.id);
    return this.onPanel(ctx);
  }

  @Hears(/панель\s*управ/i)
  async onPanelRegex(@Ctx() ctx: any) {
    console.log('[operator] onPanel regex text:', ctx.message?.text);
    return this.onPanel(ctx);
  }

  // Последний барьер: если кто-то ещё обрабатывает, явно перехватим кнопку
  @On('text')
  async onAnyText(@Ctx() ctx: any) {
    const txt = String(ctx.message?.text || '');
    if (/Панель управления/i.test(txt)) {
      return this.onPanel(ctx);
    }
  }

  // --- Статистика ---
  @Action('operator_stats')
  async stats(@Ctx() ctx: any) {
    if (!(await this.isOperator(ctx))) return ctx.answerCbQuery('Нет прав');
    const client = await this.pool.connect();
    try {
      const userCount = await client.query('SELECT COUNT(*) FROM users');
      const newUsersToday = await client.query('SELECT COUNT(*) FROM users WHERE first_seen >= CURRENT_DATE');
      const transactionCount = await client.query('SELECT COUNT(*) FROM transactions');
      const blockedUsers = await client.query('SELECT COUNT(*) FROM users WHERE is_blocked = true');
      const dealsStats = await this.deals.getDealsStats();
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
  async users(@Ctx() ctx: any) {
    if (!(await this.isOperator(ctx))) return ctx.answerCbQuery('Нет прав');
    const client = await this.pool.connect();
    try {
      const users = await client.query(
        'SELECT telegram_id, username, first_name, first_seen, is_blocked FROM users ORDER BY first_seen DESC LIMIT 10',
      );
      let text = '👥 Последние 10 пользователей:\n\n';
      users.rows.forEach((u: any, i: number) => {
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
  async askBlock(@Ctx() ctx: any) {
    if (!(await this.isOperator(ctx))) return ctx.answerCbQuery('Нет прав');
    ctx.session.blockingUser = true;
    await ctx.answerCbQuery();
    await ctx.reply('🔒 Введите ID пользователя для блокировки:');
  }

  @Action('operator_unblock')
  async askUnblock(@Ctx() ctx: any) {
    if (!(await this.isOperator(ctx))) return ctx.answerCbQuery('Нет прав');
    ctx.session.unblockingUser = true;
    await ctx.answerCbQuery();
    await ctx.reply('🔓 Введите ID пользователя для разблокировки:');
  }

  @On('text')
  async onText(@Ctx() ctx: any) {
    if (!(await this.isOperator(ctx))) return; // не шумим обычным пользователям
    const text = ctx.message.text?.trim();
    // Блокировка
    if (ctx.session.blockingUser) {
      const id = Number(text);
      if (Number.isNaN(id)) return ctx.reply('❌ Неверный ID, попробуйте снова.');
      await this.pool.query('UPDATE users SET is_blocked = true WHERE telegram_id = $1', [id]);
      ctx.session.blockingUser = false;
      return ctx.reply(`✅ Пользователь ${id} заблокирован`);
    }
    // Разблокировка
    if (ctx.session.unblockingUser) {
      const id = Number(text);
      if (Number.isNaN(id)) return ctx.reply('❌ Неверный ID, попробуйте снова.');
      await this.pool.query('UPDATE users SET is_blocked = false WHERE telegram_id = $1', [id]);
      ctx.session.unblockingUser = false;
      return ctx.reply(`✅ Пользователь ${id} разблокирован`);
    }

    // Режим ввода инструкций
    if (ctx.session.sendingInstructions && ctx.session.dealId) {
      const dealId = Number(ctx.session.dealId);
      await this.deals.updateDealStatus(dealId, DealStatus.OPEN, {
        operator_id: Number(ctx.from.id),
        payment_instructions: text,
      });
      const deal = await this.deals.getDeal(dealId);
      await ctx.telegram.sendMessage(
        deal.user_id,
        `📝 Инструкции по оплате для сделки #${dealId}:\n\n${text}\n\n` +
          `💰 Сумма к оплате: ${deal.fiat_amount} RUB\n` +
          `💎 Вы получите: ${deal.crypto_amount} ${deal.currency}`,
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: '✅ Я оплатил', callback_data: 'deal_user_paid' }],
              [{ text: '❌ Отменить сделку', callback_data: 'deal_user_cancel' }],
            ],
          },
        },
      );
      ctx.session.sendingInstructions = false;
      ctx.session.dealId = undefined;
      return ctx.reply(`✅ Инструкции отправлены клиенту для сделки #${dealId}`);
    }

    // Завершение сделки: ввод ссылки транзакции
    if (ctx.session.completingDeal) {
      const dealId = Number(ctx.session.completingDeal);
      const deal = await this.deals.getDeal(dealId);
      if (!deal) {
        ctx.session.completingDeal = undefined;
        return ctx.reply('Сделка не найдена.');
      }
      await this.deals.completeDeal(dealId, text);
      await ctx.telegram.sendMessage(
        deal.user_id,
        `✅ Сделка #${dealId} завершена!\n\n💰 Ваша криптовалюта отправлена.\n🔗 Транзакция: ${text}`,
      );
      ctx.session.completingDeal = undefined;
      return ctx.reply(`✅ Сделка #${dealId} успешно завершена.`);
    }
  }

  // --- Сделки оператора ---
  @Action(/^operator_deals(_page_(\d+))?$/)
  async operatorDeals(@Ctx() ctx: any) {
    if (!(await this.isOperator(ctx))) return ctx.answerCbQuery('Нет прав');
    const operatorId = Number(ctx.from.id);
    const pageSize = 3;
    const pageMatch = ctx.match && ctx.match[2];
    const page = pageMatch ? parseInt(pageMatch) : 1;
    const deals = await this.deals.getOperatorDeals(operatorId);
    if (!deals.length) {
      await ctx.answerCbQuery();
      return ctx.reply('У вас пока нет сделок.');
    }
    deals.sort((a: any, b: any) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    const totalPages = Math.ceil(deals.length / pageSize);
    const start = (page - 1) * pageSize;
    const end = start + pageSize;
    const pageDeals = deals.slice(start, end);
    let text = `💰 Ваши сделки (стр. ${page}/${totalPages}):\n\n`;
    const inline_keyboard: any[] = [];
    for (const d of pageDeals) {
      const statusEmoji: Record<string, string> = {
        STATUS_NEW: '🆕',
        STATUS_OPEN: '🔄',
        STATUS_USER_CONFIRM_PAYMENT: '💰',
        STATUS_SUCCESS: '✅',
        STATUS_OPERATOR_CANCEL_PAYMENT: '❌',
        STATUS_USER_CANCEL_PAYMENT: '❌',
        STATUS_PENDING_CHECK: '⏰',
      };
      text += `${statusEmoji[d.status] || '❓'} Сделка #${d.id}\n   ${d.currency}: ${d.crypto_amount}\n   RUB: ${d.fiat_amount}\n   Статус: ${d.status}\n   Дата: ${new Date(
        d.created_at,
      ).toLocaleDateString('ru-RU')}\n`;
      const dealButtons: any[] = [{ text: '✉️ Ответить', callback_data: `reply_deal_${d.id}` }];
      switch (d.status) {
        case DealStatus.NEW:
          dealButtons.push({ text: '📝 Инструкции', callback_data: `deal_send_instructions_${d.id}` });
          break;
        case DealStatus.OPEN:
          dealButtons.push({ text: '📝 Инструкции', callback_data: `deal_send_instructions_${d.id}` });
          dealButtons.push({ text: '❌ Отменить', callback_data: `deal_operator_cancel_${d.id}` });
          break;
        case DealStatus.USER_CONFIRM_PAYMENT:
        case DealStatus.PENDING_CHECK:
          dealButtons.push({ text: '✅ Завершить', callback_data: `deal_complete_${d.id}` });
          dealButtons.push({ text: '❌ Отменить', callback_data: `deal_operator_cancel_${d.id}` });
          break;
        case DealStatus.SUCCESS:
          dealButtons.push({ text: '✅ Завершена', callback_data: `deal_view_${d.id}` });
          break;
        case DealStatus.OPERATOR_CANCEL_PAYMENT:
        case DealStatus.USER_CANCEL_PAYMENT:
          dealButtons.push({ text: '❌ Отменена', callback_data: `deal_view_${d.id}` });
          break;
      }
      inline_keyboard.push(dealButtons);
    }
    const navRow: any[] = [];
    if (page > 1) navRow.push({ text: '⬅️ Назад', callback_data: `operator_deals_page_${page - 1}` });
    if (page < totalPages) navRow.push({ text: 'Вперёд ➡️', callback_data: `operator_deals_page_${page + 1}` });
    if (navRow.length) inline_keyboard.push(navRow);
    await ctx.answerCbQuery();
    return ctx.reply(text, { reply_markup: { inline_keyboard } });
  }

  @Action(/^reply_deal_(\d+)$/)
  async replyDeal(@Ctx() ctx: any) {
    if (!(await this.isOperator(ctx))) return ctx.answerCbQuery('Нет прав');
    const dealId = ctx.match[1];
    ctx.session.replyDealId = dealId;
    ctx.session.sendingMessage = true;
    await ctx.answerCbQuery();
    await ctx.reply(`Введите сообщение для клиента по сделке #${dealId}:`);
  }

  @Action(/^deal_send_instructions_(\d+)$/)
  async sendInstructionsAsk(@Ctx() ctx: any) {
    if (!(await this.isOperator(ctx))) return ctx.answerCbQuery('Нет прав');
    const dealId = Number(ctx.match[1]);
    ctx.session.sendingInstructions = true;
    ctx.session.dealId = dealId;
    await ctx.answerCbQuery();
    await ctx.reply('Введите инструкции по оплате для клиента:');
  }

  @Action(/^deal_complete_(\d+)$/)
  async completeDealAsk(@Ctx() ctx: any) {
    if (!(await this.isOperator(ctx))) return ctx.answerCbQuery('Нет прав');
    const dealId = Number(ctx.match[1]);
    const deal = await this.deals.getDeal(dealId);
    if (!deal) {
      await ctx.answerCbQuery();
      return ctx.reply('Сделка не найдена.');
    }
    ctx.session.completingDeal = dealId;
    await ctx.answerCbQuery();
    await ctx.reply(`Введите ссылку на транзакцию для завершения сделки #${dealId}:`);
  }

  @Action(/^deal_view_(\d+)$/)
  async viewDeal(@Ctx() ctx: any) {
    if (!(await this.isOperator(ctx))) return ctx.answerCbQuery('Нет прав');
    const dealId = Number(ctx.match[1]);
    const d = await this.deals.getDeal(dealId);
    if (!d) {
      await ctx.answerCbQuery();
      return ctx.reply('Сделка не найдена.');
    }
    await ctx.answerCbQuery();
    await ctx.reply(
      `📋 Детали сделки #${dealId}\n\n` +
        `💰 Валюта: ${d.currency}\n` +
        `💎 Сумма: ${d.crypto_amount} ${d.currency}\n` +
        `💵 RUB: ${d.fiat_amount}\n` +
        `👛 Кошелек: ${d.wallet_address}\n` +
        `📊 Статус: ${d.status}\n` +
        `📅 Создана: ${new Date(d.created_at).toLocaleString('ru-RU')}`,
    );
  }

  @Action(/^deal_operator_cancel_(\d+)$/)
  async cancelDeal(@Ctx() ctx: any) {
    if (!(await this.isOperator(ctx))) return ctx.answerCbQuery('Нет прав');
    const dealId = Number(ctx.match[1]);
    const d = await this.deals.getDeal(dealId);
    if (!d) {
      await ctx.answerCbQuery();
      return ctx.reply('Сделка не найдена.');
    }
    await this.deals.cancelDeal(dealId, 'operator', 'Отменено оператором');
    await ctx.telegram.sendMessage(d.user_id, `❌ Сделка #${dealId} отменена оператором.`);
    await ctx.answerCbQuery();
    await ctx.reply(`❌ Сделка #${dealId} отменена.`);
  }

  // Реферальные выплаты список
  @Action('operator_earnings')
  async operatorEarnings(@Ctx() ctx: any) {
    if (!(await this.isOperator(ctx))) return ctx.answerCbQuery('Нет прав');
    const list = await this.earnings.getPendingEarnings(20);
    if (!list.length) {
      await ctx.answerCbQuery();
      return ctx.reply('💸 Нет ожидающих выплат реферальных начислений.');
    }
    let text = '💸 Ожидающие реферальные выплаты:\n\n';
    let total = 0;
    for (const e of list) {
      total += Number(e.commission_amount);
      text += `@${e.username || 'unknown'} (ID: ${e.referrer_id}) — ${e.commission_amount} RUB за сделку #${e.deal_id}\n`;
      text += `🔗 /pay_earning_${e.id}\n\n`;
    }
    text += `Итого к выплате: ${total.toFixed(2)} RUB`;
    await ctx.answerCbQuery();
    await ctx.reply(text);
  }
}


