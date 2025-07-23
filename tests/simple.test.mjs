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

it('Импортируется keyboards.js без ошибок', async () => {
  const keyboards = await import('../src/keyboards.js');
  assert.ok(keyboards);
}); 