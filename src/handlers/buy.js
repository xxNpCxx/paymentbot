import { Scenes } from 'telegraf';

export const buyScene = new Scenes.BaseScene('buy');

buyScene.enter(async (ctx) => {
  await ctx.reply('Покупка временно недоступна.');
  await ctx.scene.leave();
}); 