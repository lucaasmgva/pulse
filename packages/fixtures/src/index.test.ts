/**
 * @arquivo  packages/fixtures/src/index.test.ts
 * @resumo   Garante que a semente dos dados mock permaneça determinística.
 * @porque   Replays e testes de interface precisam produzir o mesmo resultado sempre.
 * @modulo   M1 Fundação
 */
import { describe, expect, it } from 'vitest';
import {
  createDailyCandlesFixture,
  createSimulationMarketFixture,
  fixtureMetadata,
  marketQuotesFixture,
} from './index.js';

describe('fixtureMetadata', () => {
  it('publishes a stable synthetic seed', () => {
    expect(fixtureMetadata).toEqual({ seed: 20260101, source: 'synthetic' });
  });

  it('publishes a stable market snapshot with unique symbols', () => {
    expect(marketQuotesFixture.slice(0, 6).map((quote) => quote.symbol)).toEqual([
      'BTC',
      'ETH',
      'SOL',
      'XRP',
      'TOTAL3',
      'BTC.D',
    ]);
    expect(new Set(marketQuotesFixture.map((quote) => quote.symbol)).size).toBe(
      marketQuotesFixture.length,
    );
    expect(marketQuotesFixture).toHaveLength(500);
    expect(marketQuotesFixture.at(-1)).toMatchObject({ symbol: 'P494', name: 'Pulse Asset 494' });
  });

  it('generates deterministic UTC candles ending at the snapshot price', () => {
    const first = createDailyCandlesFixture('BTC');
    const second = createDailyCandlesFixture('BTC');
    expect(first).toEqual(second);
    expect(first).toHaveLength(180);
    expect(first[0]?.time).toBe('2026-06-08');
    expect(first.at(-1)?.close).toBe(97_420.63);
    expect(first.every((candle) => candle.low <= candle.open && candle.high >= candle.close)).toBe(
      true,
    );
    expect(createDailyCandlesFixture('TOTAL3')).toEqual([]);
  });

  it('generates ten deterministic long market series and an exchange-rate series', () => {
    const first = createSimulationMarketFixture('2020-01-01', '2020-01-03');
    const second = createSimulationMarketFixture('2020-01-01', '2020-01-03');
    expect(first).toEqual(second);
    expect(Object.keys(first.pricesUsdBySymbol)).toHaveLength(10);
    expect(first.pricesUsdBySymbol.BTC).toHaveLength(3);
    expect(first.usdToBrl).toHaveLength(3);
    expect(createSimulationMarketFixture('invalid', '2020-01-01').usdToBrl).toEqual([]);
  });
});
