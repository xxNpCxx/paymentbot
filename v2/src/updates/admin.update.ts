import { Command, Ctx, Update, Action } from 'nestjs-telegraf';
import { SettingsService } from '../settings/settings.service';
import { MultiLevelReferralsService } from '../referrals/multi-level-referrals.service';
import { WithdrawalRequestsService } from '../referrals/withdrawal-requests.service';
import { WithdrawalRequestStatus } from '../referrals/withdrawal-requests.service';
import { ReferralsModule } from '../referrals/referrals.module';

@Update()
export class AdminUpdate {
  constructor(
    private readonly settings: SettingsService,
    private readonly multiLevelReferrals: MultiLevelReferralsService,
    private readonly withdrawalRequests: WithdrawalRequestsService,
  ) {}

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

  @Action('admin_settings')
  async onAdminSettings(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    
    if (ctx.from.id !== 161693997) {
      await ctx.reply('❌ Нет доступа');
      return;
    }

    try {
      const commission = await this.settings.getCommissionPercent();
      const referralCommission = await this.settings.getReferralCommissionPercent();
      
      let message = `⚙️ Настройки системы\n\n`;
      message += `💸 Комиссия обменника: ${(commission * 100).toFixed(2)}%\n`;
      message += `👥 Реферальная комиссия: ${(referralCommission * 100).toFixed(2)}%\n\n`;
      message += `💡 Выберите действие:`;

      await ctx.reply(message, {
        reply_markup: {
          inline_keyboard: [
            [
              { text: '💸 Изменить комиссию', callback_data: 'edit_commission' },
              { text: '👥 Изменить реф. комиссию', callback_data: 'edit_referral_commission' }
            ],
            [
              { text: '🔄 Обновить', callback_data: 'refresh_settings' },
              { text: '❌ Закрыть', callback_data: 'exit_settings' }
            ]
          ]
        }
      });
    } catch (error) {
      console.error('[AdminUpdate] Ошибка при получении настроек:', error);
      await ctx.reply('❌ Ошибка при получении настроек');
    }
  }

  @Action('admin_stats')
  async onAdminStats(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    
    if (ctx.from.id !== 161693997) {
      await ctx.reply('❌ Нет доступа');
      return;
    }

    try {
      // Здесь можно добавить получение статистики из других сервисов
      let message = `📊 Статистика системы\n\n`;
      message += `📈 Общая статистика:\n`;
      message += `• Пользователей: загрузка...\n`;
      message += `• Сделок: загрузка...\n`;
      message += `• Объем: загрузка...\n\n`;
      message += `💡 Выберите действие:`;

      await ctx.reply(message, {
        reply_markup: {
          inline_keyboard: [
            [
              { text: '👥 Статистика пользователей', callback_data: 'user_stats' },
              { text: '💰 Статистика сделок', callback_data: 'deal_stats' }
            ],
            [
              { text: '🔄 Обновить', callback_data: 'refresh_stats' },
              { text: '❌ Закрыть', callback_data: 'exit_settings' }
            ]
          ]
        }
      });
    } catch (error) {
      console.error('[AdminUpdate] Ошибка при получении статистики:', error);
      await ctx.reply('❌ Ошибка при получении статистики');
    }
  }

  @Action('admin_operators')
  async onAdminOperators(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    
    if (ctx.from.id !== 161693997) {
      await ctx.reply('❌ Нет доступа');
      return;
    }

    try {
      let message = `👥 Управление операторами\n\n`;
      message += `🔧 Функции управления:\n`;
      message += `• Добавить оператора\n`;
      message += `• Удалить оператора\n`;
      message += `• Просмотр списка операторов\n`;
      message += `• Настройка прав доступа\n\n`;
      message += `💡 Выберите действие:`;

      await ctx.reply(message, {
        reply_markup: {
          inline_keyboard: [
            [
              { text: '➕ Добавить оператора', callback_data: 'add_operator' },
              { text: '➖ Удалить оператора', callback_data: 'remove_operator' }
            ],
            [
              { text: '📋 Список операторов', callback_data: 'list_operators' },
              { text: '🔐 Права доступа', callback_data: 'operator_permissions' }
            ],
            [
              { text: '🔄 Обновить', callback_data: 'refresh_operators' },
              { text: '❌ Закрыть', callback_data: 'exit_settings' }
            ]
          ]
        }
      });
    } catch (error) {
      console.error('[AdminUpdate] Ошибка при управлении операторами:', error);
      await ctx.reply('❌ Ошибка при управлении операторами');
    }
  }

  @Action('admin_referral_settings')
  async onAdminReferralSettings(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    
    if (ctx.from.id !== 161693997) {
      await ctx.reply('❌ Нет доступа');
      return;
    }

    try {
      // Получаем текущие настройки комиссий
      const commissionSettings = await this.multiLevelReferrals.getCommissionSettings();
      const withdrawalStats = await this.withdrawalRequests.getWithdrawalRequestsStats();
      
      let message = `👥 Настройки реферальной системы\n\n`;
      message += `📊 Текущие проценты комиссий:\n`;
      
      commissionSettings.forEach(setting => {
        const status = setting.is_active ? '✅' : '❌';
        message += `${status} Уровень ${setting.level}: ${(setting.commission_percent * 100).toFixed(2)}%\n`;
      });
      
      message += `\n💰 Статистика заявок на вывод:\n`;
      message += `• Всего: ${withdrawalStats.total}\n`;
      message += `• Ожидают: ${withdrawalStats.pending}\n`;
      message += `• Одобрены: ${withdrawalStats.approved}\n`;
      message += `• Отклонены: ${withdrawalStats.rejected}\n`;
      message += `• Выплачены: ${withdrawalStats.paid}\n\n`;
      
      message += `💡 Выберите действие:`;

      await ctx.reply(message, {
        reply_markup: {
          inline_keyboard: [
            [
              { text: '⚙️ Настройки комиссий', callback_data: 'commission_settings' },
              { text: '📋 Заявки на вывод', callback_data: 'withdrawal_requests' }
            ],
            [
              { text: '🔄 Обновить', callback_data: 'refresh_stats' },
              { text: '❌ Закрыть', callback_data: 'exit_settings' }
            ]
          ]
        }
      });
          } catch (error) {
        console.error('[AdminUpdate] Ошибка при получении настроек реферальной системы:', error);
        await ctx.reply('❌ Ошибка при получении настроек реферальной системы');
      }
    }

    @Action('commission_settings')
    async onCommissionSettings(@Ctx() ctx: any) {
      await ctx.answerCbQuery();
      
      if (ctx.from.id !== 161693997) {
        await ctx.reply('❌ Нет доступа');
        return;
      }

      try {
        const commissionSettings = await this.multiLevelReferrals.getCommissionSettings();
        
        let message = `⚙️ Настройки комиссий реферальной системы\n\n`;
        message += `📊 Текущие проценты:\n`;
        
        commissionSettings.forEach(setting => {
          const status = setting.is_active ? '✅' : '❌';
          message += `${status} Уровень ${setting.level}: ${(setting.commission_percent * 100).toFixed(2)}%\n`;
        });
        
        message += `\n💡 Выберите действие:`;

        await ctx.reply(message, {
          reply_markup: {
            inline_keyboard: [
              [
                { text: '✏️ Уровень 1', callback_data: 'edit_level_1' },
                { text: '✏️ Уровень 2', callback_data: 'edit_level_2' }
              ],
              [
                { text: '✏️ Уровень 3', callback_data: 'edit_level_3' },
                { text: '🔄 Обновить', callback_data: 'refresh_stats' }
              ],
              [
                { text: '❌ Закрыть', callback_data: 'exit_settings' }
              ]
            ]
          }
        });
      } catch (error) {
        console.error('[AdminUpdate] Ошибка при получении настроек комиссий:', error);
        await ctx.reply('❌ Ошибка при получении настроек комиссий');
      }
    }

    @Action('withdrawal_requests')
    async onWithdrawalRequests(@Ctx() ctx: any) {
      await ctx.answerCbQuery();
      
      if (ctx.from.id !== 161693997) {
        await ctx.reply('❌ Нет доступа');
        return;
      }

      try {
        const requests = await this.withdrawalRequests.getAllWithdrawalRequests(WithdrawalRequestStatus.PENDING, 10, 0);
        
        if (requests.length === 0) {
          await ctx.reply('📋 Нет заявок на вывод в ожидании');
          return;
        }

        let message = `📋 Заявки на вывод (последние 10):\n\n`;
        
        requests.forEach((request, index) => {
          message += `${index + 1}. ID: ${request.id}\n`;
          message += `   Сумма: ${request.amount} ${request.currency}\n`;
          message += `   Пользователь: ${request.user_id}\n`;
          message += `   Дата: ${new Date(request.created_at).toLocaleDateString()}\n\n`;
        });
        
        message += `💡 Выберите действие:`;

        await ctx.reply(message, {
          reply_markup: {
            inline_keyboard: [
              [
                { text: '🔄 Обновить', callback_data: 'refresh_stats' },
                { text: '❌ Закрыть', callback_data: 'exit_settings' }
              ]
            ]
          }
        });
      } catch (error) {
        console.error('[AdminUpdate] Ошибка при получении заявок на вывод:', error);
        await ctx.reply('❌ Ошибка при получении заявок на вывод');
      }
    }

    @Action('refresh_stats')
    async onRefreshStats(@Ctx() ctx: any) {
      await ctx.answerCbQuery();
      return this.onAdminReferralSettings(ctx);
    }

      @Action('edit_commission')
  async onEditCommission(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    await ctx.reply('💸 Введите новую комиссию в формате: /set_commission 0.15 (15%)');
  }

  @Action('edit_referral_commission')
  async onEditReferralCommission(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    await ctx.reply('👥 Введите новую реферальную комиссию в формате: /set_referral_commission 0.25 (25%)');
  }

  @Action('refresh_settings')
  async onRefreshSettings(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    await this.onAdminSettings(ctx);
  }

  @Action('user_stats')
  async onUserStats(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    await ctx.reply('📊 Статистика пользователей\n\nФункция в разработке...');
  }

  @Action('deal_stats')
  async onDealStats(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    await ctx.reply('💰 Статистика сделок\n\nФункция в разработке...');
  }

  @Action('add_operator')
  async onAddOperator(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    await ctx.reply('➕ Добавление оператора\n\nФункция в разработке...');
  }

  @Action('remove_operator')
  async onRemoveOperator(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    await ctx.reply('➖ Удаление оператора\n\nФункция в разработке...');
  }

  @Action('list_operators')
  async onListOperators(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    await ctx.reply('📋 Список операторов\n\nФункция в разработке...');
  }

  @Action('operator_permissions')
  async onOperatorPermissions(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    await ctx.reply('🔐 Права доступа операторов\n\nФункция в разработке...');
  }

  @Action('refresh_operators')
  async onRefreshOperators(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    await this.onAdminOperators(ctx);
  }

  @Action('exit_settings')
  async onExitSettings(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    await ctx.reply('❌ Настройки закрыты');
  }
}
