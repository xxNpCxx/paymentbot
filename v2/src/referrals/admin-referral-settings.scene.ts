import { Ctx, Scene, SceneEnter, On, Action } from 'nestjs-telegraf';
import { MultiLevelReferralsService } from './multi-level-referrals.service';
import { WithdrawalRequestsService, WithdrawalRequestStatus } from './withdrawal-requests.service';

interface TelegramContext {
  from?: {
    id: number;
    username?: string;
  };
  message?: {
    text?: string;
  };
  reply: (text: string, options?: { reply_markup?: unknown }) => Promise<void>;
  answerCbQuery: (text?: string) => Promise<void>;
  scene: {
    leave: () => Promise<void>;
    session: any;
  };
}

interface AdminReferralSettingsSession {
  editingLevel?: number;
  newCommissionPercent?: number;
}

@Scene('admin-referral-settings')
export class AdminReferralSettingsScene {
  constructor(
    private readonly multiLevelReferralsService: MultiLevelReferralsService,
    private readonly withdrawalRequestsService: WithdrawalRequestsService,
  ) {}

  @SceneEnter()
  async onSceneEnter(@Ctx() ctx: TelegramContext) {
    try {
      await this.showMainMenu(ctx);
    } catch (err) {
      console.error('[admin-referral-settings] Scene enter error:', err);
      await ctx.reply('❌ Произошла ошибка при входе в сцену');
      await ctx.scene.leave();
    }
  }

  /**
   * Показывает главное меню настроек
   */
  private async showMainMenu(@Ctx() ctx: TelegramContext) {
    try {
      const commissionSettings = await this.multiLevelReferralsService.getCommissionSettings();
      const withdrawalStats = await this.withdrawalRequestsService.getWithdrawalRequestsStats();

      let message = `⚙️ Настройки реферальной системы\n\n`;
      
      message += `📊 Проценты комиссий:\n`;
      commissionSettings.forEach(setting => {
        const status = setting.is_active ? '✅' : '❌';
        const percent = (setting.commission_percent * 100).toFixed(2);
        message += `${status} Уровень ${setting.level}: ${percent}%\n`;
      });

      message += `\n💰 Статистика заявок на вывод:\n`;
      message += `• Всего: ${withdrawalStats.total}\n`;
      message += `• Ожидают: ${withdrawalStats.pending}\n`;
      message += `• Одобрены: ${withdrawalStats.approved}\n`;
      message += `• Отклонены: ${withdrawalStats.rejected}\n`;
      message += `• Оплачены: ${withdrawalStats.paid}\n`;
      message += `• Сумма ожидающих: ${withdrawalStats.totalAmount.toLocaleString()} RUB\n\n`;

      message += `Выберите действие:`;

      await ctx.reply(message, {
        reply_markup: {
          inline_keyboard: [
            [
              { text: '📊 Проценты комиссий', callback_data: 'commission_settings' },
              { text: '💰 Заявки на вывод', callback_data: 'withdrawal_requests' }
            ],
            [
              { text: '🔄 Обновить статистику', callback_data: 'refresh_stats' },
              { text: '❌ Выход', callback_data: 'exit_settings' }
            ]
          ]
        }
      });
    } catch (err) {
      console.error('[admin-referral-settings] Show main menu error:', err);
      await ctx.reply('❌ Ошибка при загрузке статистики');
    }
  }

  @Action('commission_settings')
  async onCommissionSettings(@Ctx() ctx: TelegramContext) {
    try {
      const commissionSettings = await this.multiLevelReferralsService.getCommissionSettings();
      
      let message = `📊 Настройка процентов комиссий\n\n`;
      message += `Текущие настройки:\n`;
      
      commissionSettings.forEach(setting => {
        const status = setting.is_active ? '✅' : '❌';
        const percent = (setting.commission_percent * 100).toFixed(2);
        message += `${status} Уровень ${setting.level}: ${percent}%\n`;
      });

      message += `\nВыберите уровень для редактирования:`;

      await ctx.reply(message, {
        reply_markup: {
          inline_keyboard: [
            [
              { text: '1️⃣ Уровень 1', callback_data: 'edit_level_1' },
              { text: '2️⃣ Уровень 2', callback_data: 'edit_level_2' },
              { text: '3️⃣ Уровень 3', callback_data: 'edit_level_3' }
            ],
            [
              { text: '🔄 Активировать все', callback_data: 'activate_all_levels' },
              { text: '❌ Деактивировать все', callback_data: 'deactivate_all_levels' }
            ],
            [
              { text: '⬅️ Назад', callback_data: 'back_to_main' }
            ]
          ]
        }
      });
    } catch (err) {
      console.error('[admin-referral-settings] Commission settings error:', err);
      await ctx.reply('❌ Ошибка при загрузке настроек комиссий');
    }
  }

  @Action('edit_level_1')
  async onEditLevel1(@Ctx() ctx: TelegramContext) {
    await this.startEditingLevel(ctx, 1);
  }

  @Action('edit_level_2')
  async onEditLevel2(@Ctx() ctx: TelegramContext) {
    await this.startEditingLevel(ctx, 2);
  }

  @Action('edit_level_3')
  async onEditLevel3(@Ctx() ctx: TelegramContext) {
    await this.startEditingLevel(ctx, 3);
  }

  /**
   * Начинает редактирование уровня
   */
  private async startEditingLevel(@Ctx() ctx: TelegramContext, level: number) {
    try {
      const session = ctx.scene.session as AdminReferralSettingsSession;
      session.editingLevel = level;

      const commissionSettings = await this.multiLevelReferralsService.getCommissionSettings();
      const setting = commissionSettings.find(s => s.level === level);
      
      if (!setting) {
        await ctx.reply('❌ Настройка для указанного уровня не найдена');
        return;
      }

      const currentPercent = (setting.commission_percent * 100).toFixed(2);
      const status = setting.is_active ? 'активен' : 'неактивен';

      await ctx.reply(
        `📝 Редактирование уровня ${level}\n\n` +
        `Текущий процент: ${currentPercent}%\n` +
        `Статус: ${status}\n\n` +
        `Введите новый процент комиссии (от 0.01 до 100):\n` +
        `Пример: 1.5 для 1.5%`,
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: '❌ Отмена', callback_data: 'cancel_edit' }]
            ]
          }
        }
      );
    } catch (err) {
      console.error('[admin-referral-settings] Start editing level error:', err);
      await ctx.reply('❌ Ошибка при начале редактирования');
    }
  }

  @On('text')
  async onText(@Ctx() ctx: TelegramContext) {
    try {
      const text = ctx.message?.text;
      const session = ctx.scene.session as AdminReferralSettingsSession;
      
      if (!text || !session.editingLevel) return;

      // Обработка нового процента комиссии
      const newPercent = parseFloat(text);
      
      if (isNaN(newPercent) || newPercent < 0.01 || newPercent > 100) {
        await ctx.reply(
          '❌ Некорректный процент!\n\n' +
          'Введите число от 0.01 до 100\n' +
          'Пример: 1.5 для 1.5%'
        );
        return;
      }

      // Конвертируем в десятичную дробь
      const commissionPercent = newPercent / 100;
      
      // Обновляем настройку
      const success = await this.multiLevelReferralsService.updateCommissionSetting(
        session.editingLevel,
        commissionPercent
      );

      if (success) {
        await ctx.reply(
          `✅ Процент комиссии для уровня ${session.editingLevel} обновлен!\n\n` +
          `Новый процент: ${newPercent}%\n\n` +
          `Выберите следующее действие:`,
          {
            reply_markup: {
              inline_keyboard: [
                [
                  { text: '📊 Настройки комиссий', callback_data: 'commission_settings' },
                  { text: '🏠 Главное меню', callback_data: 'back_to_main' }
                ]
              ]
            }
          }
        );
      } else {
        await ctx.reply('❌ Ошибка при обновлении процента комиссии');
      }

      // Очищаем сессию
      session.editingLevel = undefined;
      session.newCommissionPercent = undefined;
    } catch (err) {
      console.error('[admin-referral-settings] Text processing error:', err);
      await ctx.reply('❌ Произошла ошибка при обработке данных');
    }
  }

  @Action('activate_all_levels')
  async onActivateAllLevels(@Ctx() ctx: TelegramContext) {
    try {
      for (let level = 1; level <= 3; level++) {
        await this.multiLevelReferralsService.toggleCommissionLevel(level, true);
      }

      await ctx.reply(
        '✅ Все уровни реферальной системы активированы!\n\n' +
        'Выберите следующее действие:',
        {
          reply_markup: {
            inline_keyboard: [
              [
                { text: '📊 Настройки комиссий', callback_data: 'commission_settings' },
                { text: '🏠 Главное меню', callback_data: 'back_to_main' }
              ]
            ]
          }
        }
      );
    } catch (err) {
      console.error('[admin-referral-settings] Activate all levels error:', err);
      await ctx.reply('❌ Ошибка при активации уровней');
    }
  }

  @Action('deactivate_all_levels')
  async onDeactivateAllLevels(@Ctx() ctx: TelegramContext) {
    try {
      for (let level = 1; level <= 3; level++) {
        await this.multiLevelReferralsService.toggleCommissionLevel(level, false);
      }

      await ctx.reply(
        '❌ Все уровни реферальной системы деактивированы!\n\n' +
        '⚠️ Внимание: комиссии не будут начисляться!\n\n' +
        'Выберите следующее действие:',
        {
          reply_markup: {
            inline_keyboard: [
              [
                { text: '📊 Настройки комиссий', callback_data: 'commission_settings' },
                { text: '🏠 Главное меню', callback_data: 'back_to_main' }
              ]
            ]
          }
        }
      );
    } catch (err) {
      console.error('[admin-referral-settings] Deactivate all levels error:', err);
      await ctx.reply('❌ Ошибка при деактивации уровней');
    }
  }

  @Action('withdrawal_requests')
  async onWithdrawalRequests(@Ctx() ctx: TelegramContext) {
    try {
      const pendingRequests = await this.withdrawalRequestsService.getAllWithdrawalRequests(WithdrawalRequestStatus.PENDING, 10, 0);
      
      if (pendingRequests.length === 0) {
        await ctx.reply(
          '✅ Нет заявок на вывод, ожидающих рассмотрения',
          {
            reply_markup: {
              inline_keyboard: [
                [{ text: '⬅️ Назад', callback_data: 'back_to_main' }]
              ]
            }
          }
        );
        return;
      }

      let message = `💰 Заявки на вывод (ожидают рассмотрения)\n\n`;
      
      pendingRequests.forEach((request, index) => {
        const daysAgo = Math.floor((Date.now() - new Date(request.created_at).getTime()) / (1000 * 60 * 60 * 24));
        message += `${index + 1}. #${request.id} - ${request.amount.toLocaleString()} ${request.currency}\n`;
        message += `   👤 ID: ${request.user_id}\n`;
        message += `   📅 ${daysAgo} дн. назад\n\n`;
      });

      message += `Выберите заявку для просмотра:`;

      const keyboard = [];
      pendingRequests.forEach((request, index) => {
        keyboard.push([{ 
          text: `#${request.id} - ${request.amount.toLocaleString()} ${request.currency}`, 
          callback_data: `view_request_${request.id}` 
        }]);
      });

      keyboard.push([{ text: '⬅️ Назад', callback_data: 'back_to_main' }]);

      await ctx.reply(message, {
        reply_markup: {
          inline_keyboard: keyboard
        }
      });
    } catch (err) {
      console.error('[admin-referral-settings] Withdrawal requests error:', err);
      await ctx.reply('❌ Ошибка при загрузке заявок на вывод');
    }
  }

  @Action('refresh_stats')
  async onRefreshStats(@Ctx() ctx: TelegramContext) {
    await this.showMainMenu(ctx);
  }

  @Action('back_to_main')
  async onBackToMain(@Ctx() ctx: TelegramContext) {
    await this.showMainMenu(ctx);
  }

  @Action('cancel_edit')
  async onCancelEdit(@Ctx() ctx: TelegramContext) {
    const session = ctx.scene.session as AdminReferralSettingsSession;
    session.editingLevel = undefined;
    session.newCommissionPercent = undefined;
    
    await this.showMainMenu(ctx);
  }

  @Action('exit_settings')
  async onExitSettings(@Ctx() ctx: TelegramContext) {
    await ctx.reply('👋 Выход из настроек реферальной системы');
    await ctx.scene.leave();
  }
}
