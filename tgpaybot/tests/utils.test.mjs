import { jest, describe, test, expect, it, beforeEach } from '@jest/globals';
import axios from 'axios';

import { validateAmount, calcTotalRub } from '../src/utils.js';

// Для асинхронных функций с моками axios используем динамический импорт
let getCryptoToUsdt, getUsdtToRub;
beforeEach(async () => {
  ({ getCryptoToUsdt, getUsdtToRub } = await import('../src/utils.js'));
  axios.get = jest.fn();
});

describe('validateAmount', () => {
  test.each([
    ['1', 1],
    ['0.5', 0.5],
    ['0,5', 0.5],
    ['  2.3 ', 2.3],
    ['1000', 1000],
  ])('валидные значения: %s', (input, expected) => {
    expect(validateAmount(input)).toBe(expected);
  });

  test.each(['', 'abc', '-1', '0', ' ', '1,2,3', '1.2.3'])('невалидные значения: %s', (input) => {
    expect(() => validateAmount(input)).toThrow();
  });
});

describe('calcTotalRub', () => {
  test.each([
    [0.001, 100000, 80, 0.2, 9600],
    [1, 1, 80, 0.2, 96.0],
    [2, 10, 70, 0.1, 1540.0],
  ])('расчет: %f, %f, %f, %f', (amount, priceUsdt, usdtRub, percent, expected) => {
    expect(calcTotalRub(amount, priceUsdt, usdtRub, percent)).toBeCloseTo(expected);
  });
});

describe('getCryptoToUsdt', () => {
  it('возвращает курс для BTC', async () => {
    axios.get.mockResolvedValueOnce = (val) => { axios.get.mockImplementationOnce(() => Promise.resolve(val)); };
    axios.get.mockResolvedValueOnce({ data: { bitcoin: { usd: 12345.67 } } });
    await expect(getCryptoToUsdt('BTC')).resolves.toBe(12345.67);
  });
  it('возвращает 1.0 для USDT', async () => {
    await expect(getCryptoToUsdt('USDT')).resolves.toBe(1.0);
  });
});

describe('getUsdtToRub', () => {
  it('возвращает курс USDT/RUB', async () => {
    axios.get.mockResolvedValueOnce = (val) => { axios.get.mockImplementationOnce(() => Promise.resolve(val)); };
    axios.get.mockResolvedValueOnce({ data: { USDT: { RUB: { rate: 79.27 } } } });
    await expect(getUsdtToRub()).resolves.toBe(79.27);
  });
}); 