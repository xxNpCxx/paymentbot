import assert from 'assert';

// --- Моки для внешних сервисов ---
const mockFn = () => {};
const mockClass = function() { return new Proxy({}, { get: () => mockFn }); };

// Telegraf и Scenes
const telegrafMock = {
  Telegraf: mockClass,
  session: () => mockFn,
  Scenes: {
    Stage: mockClass,
    BaseScene: mockClass
  }
};
// pg
const pgMock = { Pool: mockClass };
// mixpanel
const mixpanelMock = { init: () => ({ track: mockFn, people: { set: mockFn } }) };
// express
const expressMock = () => mockFn;
expressMock.json = () => mockFn;

// Подмена через глобальный require cache (для esm)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
require.cache = require.cache || {};
require.cache['telegraf'] = { exports: telegrafMock };
require.cache['pg'] = { exports: pgMock };
require.cache['mixpanel'] = { exports: mixpanelMock };
require.cache['express'] = { exports: expressMock };

// --- Smoke-тесты импорта ---
it('Импортируется bot.js без ошибок', async () => {
  const bot = await import('../src/bot.js');
  assert.ok(bot);
});

it('Импортируется analytics.js без ошибок', async () => {
  const analytics = await import('../src/analytics.js');
  assert.ok(analytics);
});

it('Импортируется users.pg.js без ошибок', async () => {
  const users = await import('../src/users.pg.js');
  assert.ok(users);
});

it('Импортируется referrals.pg.js без ошибок', async () => {
  const referrals = await import('../src/referrals.pg.js');
  assert.ok(referrals);
});

it('Импортируется keyboards.js без ошибок', async () => {
  const keyboards = await import('../src/keyboards.js');
  assert.ok(keyboards);
});

it('Импортируется menu.js без ошибок', async () => {
  const menu = await import('../src/handlers/menu.js');
  assert.ok(menu);
});

it('Импортируется buy.js без ошибок', async () => {
  const buy = await import('../src/handlers/buy.js');
  assert.ok(buy);
});

it('Импортируется operator-fsm.js без ошибок', async () => {
  const fsm = await import('../src/operator-fsm.js');
  assert.ok(fsm);
}); 