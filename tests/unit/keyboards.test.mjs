import assert from 'assert';
import { buildMainMenuRows, buildMainInlineMenuRows } from '../../src/keyboards.js';

const mockCurrencies = { BTC: {}, ETH: {} };
const mockNewsChannel = 'https://t.me/test';

describe('Keyboards business logic (pure functions)', () => {
  it('buildMainMenuRows формирует правильные строки для меню', () => {
    const rows = buildMainMenuRows(mockCurrencies);
    const flat = rows.flat();
    assert.ok(flat.includes('💸 Купить BTC'));
    assert.ok(flat.includes('💸 Купить ETH'));
    assert.ok(flat.includes('👥 Рефферальная система'));
    assert.ok(flat.includes('🆘 Поддержка оператора'));
    assert.ok(flat.includes('📜 Правила'));
    assert.ok(flat.includes('💰 Продать биткойн'));
    assert.ok(flat.includes('📰 Новостной канал'));
    assert.ok(flat.includes('⭐️ Отзывы'));
  });

  it('buildMainInlineMenuRows формирует правильные inline-кнопки', () => {
    const rows = buildMainInlineMenuRows(mockCurrencies, mockNewsChannel);
    const flat = rows.flat();
    assert.ok(flat.some(btn => btn.text === '💸 Купить BTC' && btn.callback_data === 'buy_BTC'));
    assert.ok(flat.some(btn => btn.text === '💸 Купить ETH' && btn.callback_data === 'buy_ETH'));
    assert.ok(flat.some(btn => btn.text === '👥 Рефферальная система' && btn.callback_data === 'referral_system'));
    assert.ok(flat.some(btn => btn.text === '🆘 Поддержка оператора' && btn.callback_data === 'support'));
    assert.ok(flat.some(btn => btn.text === '📜 Правила' && btn.callback_data === 'rules'));
    assert.ok(flat.some(btn => btn.text === '💰 Продать биткойн' && btn.callback_data === 'sell_btc'));
    assert.ok(flat.some(btn => btn.text === '📰 Новостной канал' && btn.url === mockNewsChannel));
    assert.ok(flat.some(btn => btn.text === '⭐️ Отзывы' && btn.url === 'https://t.me/review413n_obmen'));
  });

  it('buildMainMenuRows использует переданные валюты', () => {
    const customCurrencies = { LTC: {}, XRP: {} };
    const rows = buildMainMenuRows(customCurrencies);
    const flat = rows.flat();
    assert.ok(flat.includes('💸 Купить LTC'));
    assert.ok(flat.includes('💸 Купить XRP'));
    assert.ok(!flat.includes('💸 Купить BTC'));
  });

  it('buildMainInlineMenuRows использует переданный канал новостей', () => {
    const rows = buildMainInlineMenuRows(mockCurrencies, mockNewsChannel);
    const flat = rows.flat();
    const newsButton = flat.find(btn => btn.text === '📰 Новостной канал');
    assert.ok(newsButton);
    assert.strictEqual(newsButton.url, mockNewsChannel);
  });

  it('buildMainMenuRows возвращает корректную структуру массива', () => {
    const rows = buildMainMenuRows(mockCurrencies);
    assert.ok(Array.isArray(rows));
    rows.forEach(row => {
      assert.ok(Array.isArray(row));
      row.forEach(btn => {
        assert.ok(typeof btn === 'string');
        assert.ok(btn.length > 0);
      });
    });
  });

  it('buildMainInlineMenuRows возвращает корректную структуру объектов', () => {
    const rows = buildMainInlineMenuRows(mockCurrencies, mockNewsChannel);
    assert.ok(Array.isArray(rows));
    rows.forEach(row => {
      assert.ok(Array.isArray(row));
      row.forEach(btn => {
        assert.ok(typeof btn === 'object');
        assert.ok(typeof btn.text === 'string');
        assert.ok(btn.text.length > 0);
        assert.ok(btn.callback_data || btn.url, `Кнопка "${btn.text}" должна иметь callback_data или url`);
      });
    });
  });
}); 