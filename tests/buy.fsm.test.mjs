import { Telegraf, session, Scenes } from 'telegraf';
import { buyScene } from '../src/handlers/buy.js';
import { jest, describe, test, expect, beforeEach } from '@jest/globals';

function createTestBot() {
  const bot = new Telegraf('test');
  const stage = new Scenes.Stage([buyScene]);
  bot.use(session());
  bot.use(stage.middleware());
  return bot;
}

describe('FSM сценарий покупки', () => {
  let bot, ctx;
  beforeEach(() => {
    bot = createTestBot();
    ctx = {
      reply: jest.fn(),
      scene: { state: {}, leave: jest.fn() },
      session: {},
      message: {},
      telegram: { sendMessage: jest.fn() },
      callbackQuery: { data: 'buy_BTC' },
    };
    process.env.OPERATOR_USERNAME = '@testoperator';
  });

  test('полный сценарий покупки', async () => {
    // Вход в сцену с валютой BTC
    await buyScene.enter.middleware()(ctx, jest.fn());
    expect(ctx.reply).toHaveBeenCalledWith(
      expect.stringContaining('Укажите сумму в BTC'),
      expect.anything()
    );
    // Ввод суммы
    ctx.message.text = '0.001';
    await buyScene.middleware()(ctx, jest.fn());
    expect(ctx.reply).toHaveBeenCalledWith(
      expect.stringContaining('Курс обмена: 0.001 BTC'),
      expect.anything()
    );
    // Оплата по СБП
    ctx.scene.state.step = 'pay';
    ctx.message.text = 'Оплатить по СБП (100 RUB)';
    await buyScene.middleware()(ctx, jest.fn());
    expect(ctx.reply).toHaveBeenCalledWith(
      expect.stringContaining('Скопируйте и отправьте боту свой кошелек BTC'),
      expect.anything()
    );
    // Ввод кошелька
    ctx.scene.state.step = 'wallet';
    ctx.message.text = 'btc_wallet';
    await buyScene.middleware()(ctx, jest.fn());
    expect(ctx.reply).toHaveBeenCalledWith(
      expect.stringContaining('Проверьте данные:'),
      expect.anything()
    );
    // Подтверждение
    ctx.scene.state.step = 'confirm';
    ctx.message.text = 'Подтвердить';
    await buyScene.middleware()(ctx, jest.fn());
    expect(ctx.telegram.sendMessage).toHaveBeenCalledWith(
      '@testoperator',
      expect.stringContaining('Новая заявка!')
    );
    expect(ctx.reply).toHaveBeenCalledWith(
      expect.stringContaining('Ваша заявка отправлена оператору'),
      expect.anything()
    );
  });

  test('отмена на любом шаге', async () => {
    await buyScene.enter.middleware()(ctx, jest.fn());
    ctx.message.text = 'Отмена';
    await buyScene.hears.middleware()(ctx, jest.fn());
    expect(ctx.reply).toHaveBeenCalledWith(
      'Действие отменено.', expect.anything()
    );
    expect(ctx.scene.leave).toHaveBeenCalled();
  });
}); 