import { Update, Start, Ctx, Hears, On, Action, Command } from 'nestjs-telegraf';
import { UsersService } from '../users/users.service';
import { MenuService } from '../menu/menu.service';
import { SettingsService } from '../settings/settings.service';

@Update()
export class BotUpdate {
  constructor(private readonly users: UsersService, private readonly menu: MenuService, private readonly settings: SettingsService) {}
  @Start()
  async onStart(@Ctx() ctx: any) {
    await this.users.upsertFromContext(ctx);
    await this.menu.sendMainMenu(ctx);
  }

  // Убираем глобальный перехват всех сообщений, чтобы не блокировать другие @Hears

  @Hears('💰 Мои сделки')
  async onMyDeals(@Ctx() ctx: any) {
    await ctx.reply('Раздел Мои сделки в разработке в v2.');
  }

  @Hears(['🏠 Главное меню', 'Главное меню'])
  async onMainMenu(@Ctx() ctx: any) {
    await this.users.upsertFromContext(ctx);
    await this.menu.sendMainMenu(ctx);
  }

  @Action('main_menu')
  async onMainMenuAction(@Ctx() ctx: any) {
    await ctx.answerCbQuery();
    await this.menu.sendMainMenu(ctx);
  }

  @Command('operator')
  async onOperatorCmd(@Ctx() ctx: any) {
    const userId = String(ctx.from?.id);
    const isOp = await this.settings.checkRole(userId, 'operator');
    if (!isOp) {
      await ctx.reply('❌ У вас нет прав оператора');
      return;
    }
    await ctx.reply('👨‍💼 Панель управления');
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
}
