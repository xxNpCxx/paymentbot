import { Scenes } from 'telegraf';

export const manageOperatorsScene = new Scenes.BaseScene('manage_operators');

// TODO: Добавить enter, actions и обработчики для управления операторами

manageOperatorsScene.enter(async (ctx) => {
  await ctx.reply('Управление операторами (заглушка).');
}); 