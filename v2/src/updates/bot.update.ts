import { Update, Start, Ctx, Hears } from 'nestjs-telegraf';

@Update()
export class BotUpdate {
  @Start()
  async onStart(@Ctx() ctx: any) {
    await ctx.reply('Привет! Это v2 на NestJS.');
  }

  @Hears('Купить')
  async onBuy(@Ctx() ctx: any) {
    await ctx.reply('Сцены будут добавлены позже.');
  }
}
