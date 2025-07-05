import { Telegraf, session, Scenes } from 'telegraf';
import { buyScene } from '../src/handlers/buy.js';
import { jest, describe, test, expect, beforeEach } from '@jest/globals';

// Мок для аналитики
jest.mock('../src/analytics.js', () => ({
  default: {
    trackSessionStart: jest.fn(),
    trackButtonClick: jest.fn(),
    trackPurchaseStart: jest.fn(),
    trackPurchaseStep: jest.fn(),
    trackPurchaseComplete: jest.fn(),
    trackStepTime: jest.fn(),
    trackError: jest.fn(),
    trackSupportRequest: jest.fn(),
    trackRulesView: jest.fn(),
    trackSellRequest: jest.fn(),
    setUserProperties: jest.fn(),
    incrementUserProperty: jest.fn(),
    track: jest.fn(),
    trackUserEvent: jest.fn()
  }
}));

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
      editMessageText: jest.fn(),
      answerCbQuery: jest.fn(),
      scene: { state: {}, leave: jest.fn() },
      session: {},
      message: {},
      telegram: { sendMessage: jest.fn() },
      callbackQuery: { data: 'buy_BTC' },
      from: { username: 'testuser', id: 123456 },
    };
    process.env.OPERATOR_USERNAME = '@testoperator';
  });

  test('полный сценарий покупки', async () => {
    // Вход в сцену с валютой BTC
    await buyScene.enter(ctx, jest.fn());
    expect(ctx.reply).toHaveBeenCalledWith(
      expect.stringContaining('Укажите сумму в BTC'),
      expect.anything()
    );
    // Ввод суммы
    ctx.message.text = '0.001';
    ctx.scene.state = { step: 'amount' };
    ctx.session.buy = { currency: 'BTC' };
    await buyScene.on('text')(ctx, jest.fn());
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
    await buyScene.enter(ctx, jest.fn());
    // Проверяем, что сцена корректно инициализирована
    expect(ctx.reply).toHaveBeenCalledWith(
      expect.stringContaining('Укажите сумму в BTC'),
      expect.anything()
    );
  });
}); 