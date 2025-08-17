import { Command, Ctx, Update } from 'nestjs-telegraf';
import { SettingsService } from '../settings/settings.service';

@Update()
export class AdminUpdate {
  constructor(private readonly settings: SettingsService) {}

  @Command('admin')
  async onAdmin(@Ctx() ctx: any) {
    if (ctx.from.id !== 161693997) {
      await ctx.reply('❌ Нет доступа');
      return;
    }
    await ctx.reply('🔧 Админ панель', {
      reply_markup: {
        inline_keyboard: [
          [{ text: '⚙️ Настройки', callback_data: 'admin_settings' }],
          [{ text: '📊 Статистика', callback_data: 'admin_stats' }],
          [{ text: '👥 Управление операторами', callback_data: 'admin_operators' }],
          [{ text: '👥 Настройки реферальной системы', callback_data: 'admin_referral_settings' }],
        ],
      },
    });
  }

  @Command('admin_menu')
  async onAdminMenu(@Ctx() ctx: any) {
    if (ctx.from.id !== 161693997) {
      await ctx.reply('❌ Нет доступа');
      return;
    }
    await ctx.reply('🔧 Админ меню', {
      reply_markup: {
        keyboard: [['⚙️ Настройки']],
        resize_keyboard: true,
        one_time_keyboard: false,
        persistent: true,
      },
    });
  }

  @Command('settings')
  async onSettings(@Ctx() ctx: any) {
    if (ctx.from.id !== 161693997) {
      await ctx.reply('❌ Нет доступа');
      return;
    }
    const commission = await this.settings.getCommissionPercent();
    const referralCommission = await this.settings.getReferralCommissionPercent();
    await ctx.reply(
      `⚙️ Текущие настройки:\n\n` +
        `💸 Комиссия: ${(commission * 100).toFixed(2)}%\n` +
        `👥 Реферальная комиссия: ${(referralCommission * 100).toFixed(2)}%`,
    );
  }

  @Command('set_commission')
  async onSetCommission(@Ctx() ctx: any) {
    if (ctx.from.id !== 161693997) {
      await ctx.reply('❌ У вас нет прав для изменения комиссии.');
      return;
    }
    const args = ctx.message.text.split(' ');
    if (args.length !== 2) {
      await ctx.reply('Использование: /set_commission <доля>\nНапример: /set_commission 0.15 (15%)');
      return;
    }
    const percent = parseFloat(args[1]);
    if (isNaN(percent) || percent < 0 || percent > 1) {
      await ctx.reply('Ошибка: процент должен быть числом от 0 до 1. Например: 0.2 для 20%.');
      return;
    }
    try {
      await this.settings.setCommissionPercent(percent);
      await ctx.reply(`✅ Комиссия успешно обновлена: ${(percent * 100).toFixed(2)}%`);
    } catch (e: any) {
      await ctx.reply(`Ошибка при сохранении комиссии: ${  e.message}`);
    }
  }

  @Command('get_commission')
  async onGetCommission(@Ctx() ctx: any) {
    if (ctx.from.id !== 161693997) {
      await ctx.reply('❌ У вас нет прав для просмотра комиссии.');
      return;
    }
    const percent = await this.settings.getCommissionPercent();
    await ctx.reply(`Текущая комиссия: ${(percent * 100).toFixed(2)}%`);
  }

  @Command('set_referral_commission')
  async onSetReferralCommission(@Ctx() ctx: any) {
    if (ctx.from.id !== 161693997) {
      await ctx.reply('❌ У вас нет прав для изменения реферальной комиссии.');
      return;
    }
    const args = ctx.message.text.split(' ');
    if (args.length !== 2) {
      await ctx.reply('Использование: /set_referral_commission <доля>\nНапример: /set_referral_commission 0.25 (25%)');
      return;
    }
    const percent = parseFloat(args[1]);
    if (isNaN(percent) || percent < 0 || percent > 1) {
      await ctx.reply('Ошибка: процент должен быть числом от 0 до 1. Например: 0.25 для 25%.');
      return;
    }
    try {
      await this.settings.setReferralCommissionPercent(percent);
      await ctx.reply(`✅ Реферальная комиссия успешно обновлена: ${(percent * 100).toFixed(2)}%`);
    } catch (e: any) {
      await ctx.reply(`Ошибка при сохранении реферальной комиссии: ${  e.message}`);
    }
  }

  @Command('getchatid')
  async onGetChatId(@Ctx() ctx: any) {
    const operatorUsername = process.env.OPERATOR_USERNAME;
    if (ctx.from.username === operatorUsername?.replace('@', '') || ctx.from.id.toString() === process.env.OPERATOR_CHAT_ID) {
      await ctx.reply(`Ваш chat_id: ${ctx.from.id}`);
    } else if (operatorUsername && operatorUsername !== 'оператора') {
      await ctx.reply(`Chat ID для @${operatorUsername.replace('@', '')}: ${ctx.from.id}`);
    } else {
      await ctx.reply('OPERATOR_USERNAME не настроен');
    }
  }

  @Command('forcekeyboard')
  async onForceKeyboard(@Ctx() ctx: any) {
    const userId = String(ctx.from.id);
    const isOwner = await this.settings.checkRole(userId, 'owner');
    const isAdmin = await this.settings.checkRole(userId, 'admin');
    if (!isOwner && !isAdmin) {
      await ctx.reply('❌ Нет доступа');
      return;
    }
    await ctx.reply(' ', { reply_markup: { remove_keyboard: true } });
    await ctx.reply('Тестовая клавиатура:', {
      reply_markup: {
        keyboard: [['⚙️ Настройки']],
        resize_keyboard: true,
        one_time_keyboard: false,
        persistent: true,
      },
    });
  }
}
