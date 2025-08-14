import { Update, Start, Ctx, Hears, On } from 'nestjs-telegraf';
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

  @On('message')
  async onAny(@Ctx() ctx: any) {
    await this.users.upsertFromContext(ctx);
  }

  @Hears('Купить')
  async onBuy(@Ctx() ctx: any) {
    await ctx.reply('Сцены будут добавлены позже.');
  }
}
