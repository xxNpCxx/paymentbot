import { Update, Start, Ctx, Hears, On, Action } from 'nestjs-telegraf';
import { UsersService } from '../users/users.service';
import { MenuService } from '../menu/menu.service';

@Update()
export class BotUpdate {
  constructor(private readonly users: UsersService, private readonly menu: MenuService) {}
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
}
