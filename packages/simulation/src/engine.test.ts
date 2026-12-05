/**
 * @arquivo  packages/simulation/src/engine.test.ts
 * @resumo   Especifica por TDD as regras financeiras e casos de borda da F7.
 * @porque   Pequenas diferenças de data, caixa ou taxa alteram toda a série e precisam ser explícitas.
 * @modulo   M9 Máquina do Tempo
 */
import { describe, expect, it } from 'vitest';
import { simulatePortfolio } from './engine.js';
import type { SimulationInput } from './types.js';

function input(overrides: Partial<SimulationInput> = {}): SimulationInput {
  return {
    allocations: [{ symbol: 'BTC', weightPercent: 100 }],
    initialValueBrl: 1_000,
    startDate: '2024-01-01',
    endDate: '2024-01-03',
    pricesUsdBySymbol: {
      BTC: [
        { date: '2024-01-01', value: 10 },
        { date: '2024-01-03', value: 20 },
      ],
    },
    usdToBrl: [
      { date: '2024-01-01', value: 5 },
      { date: '2024-01-03', value: 6 },
    ],
    rebalancePolicy: 'never',
    ...overrides,
  };
}

describe('simulatePortfolio', () => {
  it('forward-fills missing prices and exchange rates', () => {
    const result = simulatePortfolio(input());
    expect(result.series.map((point) => point.valueUsd)).toEqual([200, 200, 400]);
    expect(result.series.map((point) => point.baselineBrl)).toEqual([1_000, 1_000, 1_200]);
    expect(result.cumulativeReturnPercent).toBe(100);
    expect(result.baselineReturnPercent).toBe(20);
  });

  it('uses the last historical point before the requested start date', () => {
    const result = simulatePortfolio(
      input({
        pricesUsdBySymbol: { BTC: [{ date: '2023-12-29', value: 8 }] },
        usdToBrl: [{ date: '2023-12-29', value: 4 }],
      }),
    );
    expect(result.series[0]).toMatchObject({ valueUsd: 250, valueBrl: 1_000 });
    expect(result.events.map((event) => event.type)).toEqual(['INITIAL_ALLOCATION']);
  });

  it('normalizes an unsorted source series before forward-fill', () => {
    const result = simulatePortfolio(
      input({
        pricesUsdBySymbol: {
          BTC: [
            { date: '2024-01-03', value: 20 },
            { date: '2024-01-01', value: 10 },
          ],
        },
      }),
    );
    expect(result.series.map((point) => point.valueUsd)).toEqual([200, 200, 400]);
  });

  it('accepts a valid leap day', () => {
    const result = simulatePortfolio(
      input({
        startDate: '2024-02-29',
        endDate: '2024-02-29',
        pricesUsdBySymbol: { BTC: [{ date: '2024-02-29', value: 10 }] },
        usdToBrl: [{ date: '2024-02-29', value: 5 }],
      }),
    );
    expect(result.series[0]?.date).toBe('2024-02-29');
  });

  it('accepts February 29 in a year divisible by 400', () => {
    const result = simulatePortfolio(
      input({
        startDate: '2000-02-29',
        endDate: '2000-02-29',
        pricesUsdBySymbol: { BTC: [{ date: '2000-02-29', value: 10 }] },
        usdToBrl: [{ date: '2000-02-29', value: 5 }],
      }),
    );
    expect(result.series[0]?.date).toBe('2000-02-29');
  });

  it('keeps an unavailable asset in cash and invests on its first price', () => {
    const result = simulatePortfolio(
      input({ pricesUsdBySymbol: { BTC: [{ date: '2024-01-02', value: 20 }] } }),
    );
    expect(result.series.map((point) => point.valueUsd)).toEqual([200, 200, 200]);
    expect(result.events.map((event) => event.type)).toEqual([
      'INITIAL_ALLOCATION',
      'DEFERRED_ALLOCATION',
      'DEFERRED_INVESTED',
    ]);
  });

  it('applies purchase and rebalance fees', () => {
    const result = simulatePortfolio(
      input({
        allocations: [
          { symbol: 'BTC', weightPercent: 50 },
          { symbol: 'ETH', weightPercent: 50 },
        ],
        endDate: '2024-02-01',
        pricesUsdBySymbol: {
          BTC: [
            { date: '2024-01-01', value: 10 },
            { date: '2024-02-01', value: 20 },
          ],
          ETH: [
            { date: '2024-01-01', value: 10 },
            { date: '2024-02-01', value: 10 },
          ],
        },
        usdToBrl: [{ date: '2024-01-01', value: 5 }],
        rebalancePolicy: 'monthly',
        feePercent: 1,
      }),
    );
    expect(result.events.some((event) => event.type === 'REBALANCED')).toBe(true);
    expect(result.totalFeesUsd).toBeGreaterThan(2);
  });

  it('rebalances quarterly only at quarter boundaries', () => {
    const result = simulatePortfolio(
      input({
        startDate: '2024-02-28',
        endDate: '2024-04-01',
        rebalancePolicy: 'quarterly',
        pricesUsdBySymbol: { BTC: [{ date: '2024-02-28', value: 10 }] },
        usdToBrl: [{ date: '2024-02-28', value: 5 }],
      }),
    );
    expect(
      result.events.filter((event) => event.type === 'REBALANCED').map((event) => event.date),
    ).toEqual(['2024-04-01']);
  });

  it('preserves the target cash weight for an asset still unavailable at rebalance', () => {
    const result = simulatePortfolio(
      input({
        allocations: [
          { symbol: 'BTC', weightPercent: 50 },
          { symbol: 'ETH', weightPercent: 50 },
        ],
        endDate: '2024-02-01',
        pricesUsdBySymbol: {
          BTC: [{ date: '2024-01-01', value: 10 }],
          ETH: [{ date: '2024-03-01', value: 10 }],
        },
        usdToBrl: [{ date: '2024-01-01', value: 5 }],
        rebalancePolicy: 'monthly',
      }),
    );
    expect(result.series.at(-1)?.valueUsd).toBe(200);
  });

  it('calculates maximum drawdown from the previous peak', () => {
    const result = simulatePortfolio(
      input({
        pricesUsdBySymbol: {
          BTC: [
            { date: '2024-01-01', value: 10 },
            { date: '2024-01-02', value: 20 },
            { date: '2024-01-03', value: 10 },
          ],
        },
      }),
    );
    expect(result.maximumDrawdownPercent).toBe(-50);
  });

  it('supports a one-day UTC interval regardless of the host timezone', () => {
    const result = simulatePortfolio(
      input({
        startDate: '2024-03-10',
        endDate: '2024-03-10',
        pricesUsdBySymbol: { BTC: [{ date: '2024-03-10', value: 10 }] },
        usdToBrl: [{ date: '2024-03-10', value: 5 }],
      }),
    );
    expect(result.series).toHaveLength(1);
    expect(result.series[0]?.date).toBe('2024-03-10');
  });

  it.each([
    [{ allocations: [{ symbol: 'BTC', weightPercent: 99 }] }, 'somar 100%'],
    [{ allocations: [] }, 'ao menos uma'],
    [{ allocations: [{ symbol: ' btc ', weightPercent: 100 }] }, 'normalizados'],
    [{ allocations: [{ symbol: '', weightPercent: 100 }] }, 'únicos'],
    [{ allocations: [{ symbol: 'BTC', weightPercent: -1 }] }, 'positivos'],
    [
      {
        allocations: [
          { symbol: 'BTC', weightPercent: 50 },
          { symbol: 'BTC', weightPercent: 50 },
        ],
      },
      'únicos',
    ],
    [{ initialValueBrl: 0 }, 'positivo'],
    [{ feePercent: 100 }, 'entre 0% e 100%'],
    [{ feePercent: Number.NaN }, 'entre 0% e 100%'],
    [{ startDate: 'invalid' }, 'Data inválida'],
    [{ startDate: '2024-02-30' }, 'Data inválida'],
    [{ startDate: '2023-02-29' }, 'Data inválida'],
    [{ startDate: '2100-02-29' }, 'Data inválida'],
    [{ startDate: '2024-00-01' }, 'Data inválida'],
    [{ startDate: '2024-13-01' }, 'Data inválida'],
    [{ startDate: '2024-01-00' }, 'Data inválida'],
    [{ startDate: '2024-01-01T23:00:00-03:00' }, 'Data inválida'],
    [{ endDate: '2023-01-01' }, 'posterior'],
    [{ usdToBrl: [{ date: '2024-01-02', value: 5 }] }, 'data inicial'],
    [{ pricesUsdBySymbol: {} }, 'Série ausente'],
    [{ pricesUsdBySymbol: { BTC: [{ date: '2024-01-01', value: -1 }] } }, 'valor inválido'],
    [{ pricesUsdBySymbol: { BTC: [{ date: 'invalid', value: 1 }] } }, 'Data inválida'],
    [{ usdToBrl: [{ date: '2024-01-01', value: 0 }] }, 'valor inválido'],
    [
      {
        usdToBrl: [
          { date: '2024-01-01', value: 5 },
          { date: '2024-01-01', value: 5 },
        ],
      },
      'duplicada',
    ],
  ] satisfies readonly [Partial<SimulationInput>, string][])(
    'rejects invalid input %#',
    (overrides, message) => {
      expect(() => simulatePortfolio(input(overrides))).toThrow(message);
    },
  );
});
