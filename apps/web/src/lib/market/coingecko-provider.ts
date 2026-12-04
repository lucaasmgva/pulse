/**
 * @arquivo  apps/web/src/lib/market/coingecko-provider.ts
 * @resumo   Normaliza dados públicos da CoinGecko para o contrato de mercado do Pulse.
 * @porque   A UI consome um snapshot estável, sem conhecer endpoints, credenciais ou formatos externos.
 * @modulo   M7 Mercado e dashboard
 */
import type { MarketDataProvider, MarketQuote, MarketSnapshot } from './provider';

const apiBaseUrl = 'https://api.coingecko.com/api/v3';
const coinIds = ['bitcoin', 'ethereum', 'solana', 'ripple'] as const;
const cacheTtlMilliseconds = 60_000;

interface CoinGeckoCoin {
  readonly id: string;
  readonly symbol: string;
  readonly name: string;
  readonly current_price: number | null;
  readonly price_change_percentage_24h: number | null;
  readonly market_cap: number | null;
  readonly market_cap_change_percentage_24h: number | null;
  readonly total_volume: number | null;
}

interface CoinGeckoGlobal {
  readonly data: {
    readonly total_market_cap: { readonly usd: number | null };
    readonly total_volume: { readonly usd: number | null };
    readonly market_cap_percentage: { readonly btc: number | null };
    readonly market_cap_change_percentage_24h_usd: number | null;
    readonly updated_at: number | null;
  };
}

interface CachedSnapshot {
  readonly snapshot: MarketSnapshot;
  readonly cachedAt: number;
}

function finiteNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value))
    throw new Error(`COINGECKO_INVALID_${field}`);
  return value;
}

function quoteFromCoin(coin: CoinGeckoCoin): MarketQuote {
  const symbols = { bitcoin: 'BTC', ethereum: 'ETH', solana: 'SOL', ripple: 'XRP' } as const;
  if (!(coin.id in symbols)) throw new Error('COINGECKO_UNEXPECTED_COIN');
  return {
    symbol: symbols[coin.id as keyof typeof symbols],
    name: coin.name,
    kind: 'crypto',
    priceUsd: finiteNumber(coin.current_price, 'PRICE'),
    change24hPercent: finiteNumber(coin.price_change_percentage_24h, 'CHANGE'),
    marketCapUsd: finiteNumber(coin.market_cap, 'MARKET_CAP'),
    volume24hUsd: finiteNumber(coin.total_volume, 'VOLUME'),
  };
}

function responseError(status: number): Error {
  return new Error(`COINGECKO_HTTP_${status}`);
}

export class CoinGeckoMarketDataProvider implements MarketDataProvider {
  private cached?: CachedSnapshot;
  constructor(
    private readonly apiKey: string,
    private readonly fetcher: typeof fetch = fetch,
    private readonly now: () => number = Date.now,
  ) {}

  async getSnapshot({
    forceRefresh = false,
  }: {
    readonly forceRefresh?: boolean;
  } = {}): Promise<MarketSnapshot> {
    const now = this.now();
    if (!forceRefresh && this.cached && now - this.cached.cachedAt < cacheTtlMilliseconds) {
      return {
        ...this.cached.snapshot,
        cacheAgeSeconds: Math.floor((now - this.cached.cachedAt) / 1000),
      };
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8_000);
    try {
      const headers = { 'x-cg-demo-api-key': this.apiKey };
      const coinsUrl = new URL(`${apiBaseUrl}/coins/markets`);
      coinsUrl.search = new URLSearchParams({
        vs_currency: 'usd',
        ids: coinIds.join(','),
        price_change_percentage: '24h',
      }).toString();
      const [coinsResponse, globalResponse] = await Promise.all([
        this.fetcher(coinsUrl, { headers, signal: controller.signal, cache: 'no-store' }),
        this.fetcher(`${apiBaseUrl}/global`, {
          headers,
          signal: controller.signal,
          cache: 'no-store',
        }),
      ]);
      if (!coinsResponse.ok) throw responseError(coinsResponse.status);
      if (!globalResponse.ok) throw responseError(globalResponse.status);
      const coins = (await coinsResponse.json()) as CoinGeckoCoin[];
      const global = (await globalResponse.json()) as CoinGeckoGlobal;
      if (!Array.isArray(coins) || coins.length !== coinIds.length)
        throw new Error('COINGECKO_INVALID_COINS');
      const cryptoQuotes = coinIds.map((id) => {
        const coin = coins.find((item) => item.id === id);
        if (!coin) throw new Error('COINGECKO_MISSING_COIN');
        return quoteFromCoin(coin);
      });
      const totalMarketCap = finiteNumber(global.data.total_market_cap.usd, 'TOTAL_MARKET_CAP');
      const totalVolume = finiteNumber(global.data.total_volume.usd, 'TOTAL_VOLUME');
      const globalChange = finiteNumber(
        global.data.market_cap_change_percentage_24h_usd,
        'GLOBAL_CHANGE',
      );
      const btcDominance = finiteNumber(global.data.market_cap_percentage.btc, 'BTC_DOMINANCE');
      const btc = cryptoQuotes.find((quote) => quote.symbol === 'BTC');
      const eth = cryptoQuotes.find((quote) => quote.symbol === 'ETH');
      if (!btc || !eth) throw new Error('COINGECKO_MISSING_REQUIRED_QUOTE');
      const previousTotalMarketCap = totalMarketCap / (1 + globalChange / 100);
      const previousBtcMarketCap =
        (btc.marketCapUsd ?? 0) / (1 + this.coinChange(coins, 'bitcoin') / 100);
      const previousDominance = (previousBtcMarketCap / previousTotalMarketCap) * 100;
      const snapshot: MarketSnapshot = {
        quotes: [
          ...cryptoQuotes,
          {
            symbol: 'TOTAL3',
            name: 'Altcoins (ex-BTC/ETH)',
            kind: 'index',
            priceUsd: Math.max(
              totalMarketCap - (btc.marketCapUsd ?? 0) - (eth.marketCapUsd ?? 0),
              0,
            ),
            change24hPercent: globalChange,
            volume24hUsd: Math.max(
              totalVolume - (btc.volume24hUsd ?? 0) - (eth.volume24hUsd ?? 0),
              0,
            ),
          },
          {
            symbol: 'BTC.D',
            name: 'Dominância do Bitcoin',
            kind: 'index',
            priceUsd: btcDominance,
            change24hPercent: btcDominance - previousDominance,
          },
        ],
        observedAt: new Date(finiteNumber(global.data.updated_at, 'UPDATED_AT') * 1000),
        source: 'public-api',
        isDelayed: false,
      };
      this.cached = { snapshot, cachedAt: now };
      return snapshot;
    } finally {
      clearTimeout(timeout);
    }
  }

  private coinChange(coins: readonly CoinGeckoCoin[], id: string): number {
    const coin = coins.find((item) => item.id === id);
    return finiteNumber(coin?.market_cap_change_percentage_24h, 'MARKET_CAP_CHANGE');
  }
}
