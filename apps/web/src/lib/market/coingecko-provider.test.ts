/** @arquivo apps/web/src/lib/market/coingecko-provider.test.ts @resumo Testa normalização e cache do provider público sem realizar HTTP real. @porque Respostas externas não podem tornar os testes lentos, pagos ou não determinísticos. @modulo M7 Mercado e dashboard */
import { describe, expect, it, vi } from 'vitest';
import { CoinGeckoMarketDataProvider } from './coingecko-provider';

const coins = [
  {
    id: 'bitcoin',
    symbol: 'btc',
    name: 'Bitcoin',
    current_price: 100_000,
    price_change_percentage_24h: 2,
    market_cap: 2_000_000,
    market_cap_change_percentage_24h: 1,
    total_volume: 100_000,
  },
  {
    id: 'ethereum',
    symbol: 'eth',
    name: 'Ethereum',
    current_price: 4_000,
    price_change_percentage_24h: -1,
    market_cap: 500_000,
    market_cap_change_percentage_24h: -2,
    total_volume: 50_000,
  },
  {
    id: 'solana',
    symbol: 'sol',
    name: 'Solana',
    current_price: 200,
    price_change_percentage_24h: 3,
    market_cap: 100_000,
    market_cap_change_percentage_24h: 2,
    total_volume: 10_000,
  },
  {
    id: 'ripple',
    symbol: 'xrp',
    name: 'XRP',
    current_price: 2,
    price_change_percentage_24h: 0.5,
    market_cap: 80_000,
    market_cap_change_percentage_24h: 0.5,
    total_volume: 8_000,
  },
];
const global = {
  data: {
    total_market_cap: { usd: 3_000_000 },
    total_volume: { usd: 300_000 },
    market_cap_percentage: { btc: 60 },
    market_cap_change_percentage_24h_usd: 1,
    updated_at: 1_700_000_000,
  },
};
function response(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

describe('CoinGeckoMarketDataProvider', () => {
  it('normalizes crypto quotes and derived market indices', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(response(coins))
      .mockResolvedValueOnce(response(global));
    const provider = new CoinGeckoMarketDataProvider('demo-key', fetcher, () => 1_000);
    const snapshot = await provider.getSnapshot();
    expect(snapshot).toMatchObject({
      source: 'public-api',
      isDelayed: false,
      observedAt: new Date('2023-11-14T22:13:20.000Z'),
    });
    expect(snapshot.quotes.map((quote) => quote.symbol)).toEqual([
      'BTC',
      'ETH',
      'SOL',
      'XRP',
      'TOTAL3',
      'BTC.D',
    ]);
    expect(snapshot.quotes.find((quote) => quote.symbol === 'TOTAL3')).toMatchObject({
      priceUsd: 500_000,
      volume24hUsd: 150_000,
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('returns a cached snapshot for sixty seconds', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(response(coins))
      .mockResolvedValueOnce(response(global));
    let now = 1_000;
    const provider = new CoinGeckoMarketDataProvider('demo-key', fetcher, () => now);
    await provider.getSnapshot();
    now += 30_000;
    const cached = await provider.getSnapshot();
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(cached.cacheAgeSeconds).toBe(30);
  });

  it('bypasses the cache when an explicit refresh is requested', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementation((input) =>
        Promise.resolve(response(String(input).includes('/global') ? global : coins)),
      );
    const provider = new CoinGeckoMarketDataProvider('demo-key', fetcher, () => 1_000);
    await provider.getSnapshot();
    const refreshed = await provider.getSnapshot({ forceRefresh: true });
    expect(fetcher).toHaveBeenCalledTimes(4);
    expect(refreshed.cacheAgeSeconds).toBeUndefined();
  });

  it('rejects an unsuccessful upstream response so the selector can fall back safely', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 429 }));
    const provider = new CoinGeckoMarketDataProvider('demo-key', fetcher);
    await expect(provider.getSnapshot()).rejects.toThrow('COINGECKO_HTTP_429');
  });
});
