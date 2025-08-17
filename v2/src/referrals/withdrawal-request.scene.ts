import { Ctx, Scene, SceneEnter, On, Action } from 'nestjs-telegraf';
import { WithdrawalRequestsService } from './withdrawal-requests.service';
import { MultiLevelReferralsService } from './multi-level-referrals.service';
import { UsersService } from '../users/users.service';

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
    enter: (sceneName: string) => Promise<void>;
    leave: () => Promise<void>;
    session: any;
  };
  telegram: {
    sendMessage: (chatId: number, text: string, options?: { reply_markup?: unknown }) => Promise<void>;
  };
}

interface WithdrawalRequestSession {
  amount?: number;
  currency?: string;
  withdrawalDetails?: string;
  userInstructions?: string;
}

@Scene('withdrawal-request')
export class WithdrawalRequestScene {
  constructor(
    private readonly withdrawalRequestsService: WithdrawalRequestsService,
    private readonly multiLevelReferralsService: MultiLevelReferralsService,
    private readonly usersService: UsersService,
  ) {}

  @SceneEnter()
  async onSceneEnter(@Ctx() ctx: TelegramContext) {
    try {
      const userId = ctx.from?.id;
      if (!userId) {
        await ctx.reply('❌ Ошибка: не удалось определить пользователя');
        await ctx.scene.leave();
        return;
      }

      // Проверяем доступный баланс
      const availableBalance = await this.withdrawalRequestsService.getUserAvailableBalance(userId);
      
      if (availableBalance < 10000) {
        await ctx.reply(
          `❌ Недостаточно средств для вывода\n\n` +
          `Минимальная сумма вывода: 10,000 RUB\n` +
          `Доступно для вывода: ${availableBalance.toLocaleString()} RUB\n\n` +
          `Продолжайте привлекать рефералов для заработка!`
        );
        await ctx.scene.leave();
        return;
      }

      await ctx.reply(
        `💰 Заявка на вывод реферальных средств\n\n` +
        `Доступно для вывода: ${availableBalance.toLocaleString()} RUB\n` +
        `Минимальная сумма: 10,000 RUB\n\n` +
        `Введите сумму для вывода (в рублях):`,
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: '❌ Отмена', callback_data: 'cancel_withdrawal' }]
            ]
          }
        }
      );
    } catch (err) {
      console.error('[withdrawal-request] Scene enter error:', err);
      await ctx.reply('❌ Произошла ошибка при входе в сцену');
      await ctx.scene.leave();
    }
  }

  @On('text')
  async onText(@Ctx() ctx: TelegramContext) {
    try {
      const text = ctx.message?.text;
      const session = ctx.scene.session as WithdrawalRequestSession;
      
      if (!text) return;

      // Обработка суммы
      if (!session.amount) {
        const amount = parseFloat(text.replace(/[^\d.]/g, ''));
        
        if (isNaN(amount) || amount < 10000) {
          await ctx.reply(
            '❌ Некорректная сумма!\n\n' +
            'Введите сумму не менее 10,000 RUB (только цифры):'
          );
          return;
        }

        const availableBalance = await this.withdrawalRequestsService.getUserAvailableBalance(ctx.from!.id!);
        if (amount > availableBalance) {
          await ctx.reply(
            `❌ Недостаточно средств!\n\n` +
            `Запрошено: ${amount.toLocaleString()} RUB\n` +
            `Доступно: ${availableBalance.toLocaleString()} RUB\n\n` +
            `Введите меньшую сумму:`
          );
          return;
        }

        session.amount = amount;
        session.currency = 'RUB';

        await ctx.reply(
          `✅ Сумма: ${amount.toLocaleString()} RUB\n\n` +
          `Теперь укажите реквизиты для вывода:\n` +
          `• Номер карты\n` +
          `• Банк\n` +
          `• ФИО получателя\n\n` +
          `Отправьте реквизиты одним сообщением:`
        );
        return;
      }

      // Обработка реквизитов
      if (!session.withdrawalDetails) {
        if (text.length < 20) {
          await ctx.reply(
            '❌ Реквизиты слишком короткие!\n\n' +
            'Пожалуйста, укажите полные реквизиты для вывода средств:'
          );
          return;
        }

        session.withdrawalDetails = text;

        await ctx.reply(
          `✅ Реквизиты получены\n\n` +
          `Теперь укажите инструкции для вывода:\n` +
          `• Какую валюту выводить\n` +
          `• Куда выводить\n` +
          `• Дополнительные пожелания\n\n` +
          `Отправьте инструкции одним сообщением:`
        );
        return;
      }

      // Обработка инструкций
      if (!session.userInstructions) {
        if (text.length < 10) {
          await ctx.reply(
            '❌ Инструкции слишком короткие!\n\n' +
            'Пожалуйста, укажите подробные инструкции для вывода:'
          );
          return;
        }

        session.userInstructions = text;

        // Показываем итоговую информацию
        await ctx.reply(
          `📋 Итоговая информация заявки:\n\n` +
          `💰 Сумма: ${session.amount!.toLocaleString()} ${session.currency}\n` +
          `📝 Реквизиты: ${session.withdrawalDetails}\n` +
          `📋 Инструкции: ${session.userInstructions}\n\n` +
          `Подтвердите создание заявки:`,
          {
            reply_markup: {
              inline_keyboard: [
                [
                  { text: '✅ Подтвердить', callback_data: 'confirm_withdrawal' },
                  { text: '❌ Отменить', callback_data: 'cancel_withdrawal' }
                ]
              ]
            }
          }
        );
        return;
      }
    } catch (err) {
      console.error('[withdrawal-request] Text processing error:', err);
      await ctx.reply('❌ Произошла ошибка при обработке данных');
    }
  }

  @Action('confirm_withdrawal')
  async onConfirmWithdrawal(@Ctx() ctx: TelegramContext) {
    try {
      const session = ctx.scene.session as WithdrawalRequestSession;
      const userId = ctx.from?.id;

      if (!userId || !session.amount || !session.currency || !session.withdrawalDetails || !session.userInstructions) {
        await ctx.reply('❌ Ошибка: неполные данные заявки');
        await ctx.scene.leave();
        return;
      }

      // Создаем заявку
      const request = await this.withdrawalRequestsService.createWithdrawalRequest(
        userId,
        session.amount,
        session.currency,
        session.withdrawalDetails,
        session.userInstructions
      );

      if (!request) {
        await ctx.reply('❌ Ошибка при создании заявки');
        await ctx.scene.leave();
        return;
      }

      // Получаем информацию о пользователе
      // TODO: Добавить метод findByTelegramId в UsersService
      const user = { telegram_id: userId, username: ctx.from?.username, first_name: 'Пользователь' };
      const recentDeals = await this.withdrawalRequestsService.getUserRecentDeals(userId, 10);

      // Формируем сообщение для модераторов
      const moderatorMessage = this.formatModeratorMessage(request, user, recentDeals);

      // TODO: Отправить сообщение модераторам
      // await this.notifyModerators(moderatorMessage);

      await ctx.reply(
        `✅ Заявка на вывод создана успешно!\n\n` +
        `📋 Номер заявки: #${request.id}\n` +
        `💰 Сумма: ${request.amount.toLocaleString()} ${request.currency}\n` +
        `📅 Дата: ${request.created_at.toLocaleDateString('ru-RU')}\n\n` +
        `Ваша заявка отправлена на рассмотрение модераторам.\n` +
        `Ожидайте уведомления о статусе.`,
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: '🏠 Главное меню', callback_data: 'main_menu' }]
            ]
          }
        }
      );

      await ctx.scene.leave();
    } catch (err) {
      console.error('[withdrawal-request] Confirm withdrawal error:', err);
      await ctx.reply(`❌ Ошибка при создании заявки: ${(err as Error).message}`);
      await ctx.scene.leave();
    }
  }

  @Action('cancel_withdrawal')
  async onCancelWithdrawal(@Ctx() ctx: TelegramContext) {
    await ctx.reply(
      '❌ Создание заявки отменено',
      {
        reply_markup: {
          inline_keyboard: [
            [{ text: '🏠 Главное меню', callback_data: 'main_menu' }]
          ]
        }
      }
    );
    await ctx.scene.leave();
  }

  @Action('main_menu')
  async onMainMenu(@Ctx() ctx: TelegramContext) {
    await ctx.scene.leave();
    // TODO: Вернуться в главное меню
  }

  /**
   * Форматирует сообщение для модераторов
   */
  private formatModeratorMessage(request: any, user: any, recentDeals: any[]): string {
    let message = `🔔 НОВАЯ ЗАЯВКА НА ВЫВОД РЕФЕРАЛЬНЫХ СРЕДСТВ\n\n`;
    
    message += `👤 Пользователь:\n`;
    message += `• ID: ${user?.telegram_id}\n`;
    message += `• Имя: ${user?.first_name || 'Не указано'}\n`;
    message += `• Username: @${user?.username || 'Не указан'}\n\n`;
    
    message += `💰 Детали заявки:\n`;
    message += `• Номер: #${request.id}\n`;
    message += `• Сумма: ${request.amount.toLocaleString()} ${request.currency}\n`;
    message += `• Дата: ${request.created_at.toLocaleDateString('ru-RU')}\n\n`;
    
    message += `📝 Реквизиты:\n${request.withdrawal_details}\n\n`;
    
    message += `📋 Инструкции пользователя:\n${request.user_instructions}\n\n`;
    
    message += `📊 Последние 10 сделок пользователя:\n`;
    if (recentDeals.length > 0) {
      recentDeals.forEach((deal, index) => {
        const daysAgo = Math.floor((Date.now() - new Date(deal.created_at).getTime()) / (1000 * 60 * 60 * 24));
        message += `${index + 1}. ${deal.created_at.toLocaleDateString('ru-RU')} (${daysAgo} дн. назад) - ${deal.fiat_amount.toLocaleString()} RUB - ${deal.status}\n`;
      });
    } else {
      message += `Сделок не найдено\n`;
    }
    
    message += `\n⚠️ Требует модерации`;
    
    return message;
  }
}
