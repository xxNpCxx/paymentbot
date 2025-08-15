import { Update, Start, Ctx, Hears, Action, Command } from 'nestjs-telegraf';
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

  @Command('myid')
  async onMyId(@Ctx() ctx: any) {
    const userId = ctx.from.id;
    const username = ctx.from.username || 'не задан';
    const firstName = ctx.from.first_name || '';
    const lastName = ctx.from.last_name || '';
    const message =
      `🆔 Ваши данные:\n\n` +
      `📱 Chat ID: \`${userId}\`\n` +
      `👤 Username: @${username}\n` +
      `📝 Имя: ${firstName} ${lastName}\n\n` +
      `💡 Для копирования Chat ID выделите число выше`;
    await ctx.reply(message, { parse_mode: 'Markdown' });
  }

  // Вариант без слеша, чтобы не дублировать с @Command('myid')
  @Hears(/^myid$/i)
  async onMyIdHears(@Ctx() ctx: any) {
    return this.onMyId(ctx);
  }
}
