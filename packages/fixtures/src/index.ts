/**
 * @arquivo  packages/fixtures/src/index.ts
 * @resumo   Define a primeira fixture determinística compartilhada pelos adaptadores mock.
 * @porque   Mesmo a fundação precisa provar que dados de demonstração não variam entre máquinas ou execuções.
 * @antes    Mocks ad-hoc usavam aleatoriedade e escondiam regressões.
 * @agora    Fixtures imutáveis serão expandidas nas fases de mercado e simulação.
 * @modulo   M1 Fundação
 */
export interface FixtureMetadata {
  readonly seed: number;
  readonly source: 'synthetic';
}

export const fixtureMetadata: FixtureMetadata = {
  seed: 20260101,
  source: 'synthetic',
};

export type MarketAssetKind = 'crypto' | 'index' | 'commodity';

export interface MarketQuoteFixture {
  readonly symbol: string;
  readonly name: string;
  readonly kind: MarketAssetKind;
  readonly priceUsd: number;
  readonly change24hPercent: number;
  readonly marketCapUsd?: number;
  readonly volume24hUsd?: number;
  readonly sparkline: readonly number[];
}

export interface MarketTickFixture {
  readonly symbol: string;
  readonly priceUsd: number;
  readonly emittedAt: string;
}

/** Snapshot sintético e imutável: demonstra UI sem aparentar cotação em tempo real. */
const marketCoreQuotes: readonly MarketQuoteFixture[] = [
  {
    symbol: 'BTC',
    name: 'Bitcoin',
    kind: 'crypto',
    priceUsd: 97_420.63,
    change24hPercent: 2.84,
    marketCapUsd: 1_930_000_000_000,
    volume24hUsd: 48_200_000_000,
    sparkline: [94_700, 95_280, 94_990, 96_140, 96_820, 96_340, 97_420],
  },
  {
    symbol: 'ETH',
    name: 'Ethereum',
    kind: 'crypto',
    priceUsd: 3_645.18,
    change24hPercent: -1.27,
    marketCapUsd: 439_000_000_000,
    volume24hUsd: 24_600_000_000,
    sparkline: [3_780, 3_730, 3_705, 3_690, 3_720, 3_660, 3_645],
  },
  {
    symbol: 'SOL',
    name: 'Solana',
    kind: 'crypto',
    priceUsd: 218.44,
    change24hPercent: 4.12,
    marketCapUsd: 106_000_000_000,
    volume24hUsd: 5_900_000_000,
    sparkline: [205, 209, 207, 212, 216, 214, 218],
  },
  {
    symbol: 'XRP',
    name: 'XRP',
    kind: 'crypto',
    priceUsd: 2.31,
    change24hPercent: -0.64,
    marketCapUsd: 132_000_000_000,
    volume24hUsd: 3_400_000_000,
    sparkline: [2.28, 2.32, 2.35, 2.29, 2.27, 2.33, 2.31],
  },
  {
    symbol: 'TOTAL3',
    name: 'Altcoins (ex-BTC/ETH)',
    kind: 'index',
    priceUsd: 842_600_000_000,
    change24hPercent: 1.93,
    sparkline: [
      811_000_000_000, 821_000_000_000, 818_000_000_000, 830_000_000_000, 839_000_000_000,
      835_000_000_000, 842_600_000_000,
    ],
  },
  {
    symbol: 'BTC.D',
    name: 'Dominância do Bitcoin',
    kind: 'index',
    priceUsd: 57.18,
    change24hPercent: -0.31,
    sparkline: [57.8, 57.6, 57.4, 57.3, 57.5, 57.2, 57.18],
  },
];

function seededUnit(index: number): number {
  const value = Math.sin((fixtureMetadata.seed + index) * 12.9898) * 43_758.5453;
  return value - Math.floor(value);
}

function generatedQuote(index: number): MarketQuoteFixture {
  const unit = seededUnit(index);
  const priceUsd = Number((0.05 + unit * 850).toFixed(4));
  const change24hPercent = Number(((seededUnit(index + 500) - 0.5) * 16).toFixed(2));
  const marketCapUsd = Math.round(priceUsd * (4_000_000 + seededUnit(index + 700) * 900_000_000));
  const volume24hUsd = Math.round(marketCapUsd * (0.01 + seededUnit(index + 900) * 0.12));
  const sparkline = Array.from({ length: 16 }, (_, point) => {
    const drift = (point - 15) * (change24hPercent / 100 / 16);
    return Number(
      (priceUsd * (1 + drift + (seededUnit(index * 17 + point) - 0.5) * 0.02)).toFixed(4),
    );
  });
  return {
    symbol: `P${String(index + 1).padStart(3, '0')}`,
    name: `Pulse Asset ${String(index + 1).padStart(3, '0')}`,
    kind: 'crypto',
    priceUsd,
    change24hPercent,
    marketCapUsd,
    volume24hUsd,
    sparkline,
  };
}

/** 500 linhas determinísticas permitem validar busca e virtualização sem API externa. */
export const marketQuotesFixture: readonly MarketQuoteFixture[] = [
  ...marketCoreQuotes,
  ...Array.from({ length: 494 }, (_, index) => generatedQuote(index)),
];

export interface PublicMarketQuoteFixture {
  readonly symbol: string;
  readonly name: string;
  readonly kind: MarketAssetKind;
  readonly priceUsd: number;
  readonly change24hPercent: number;
  readonly marketCapUsd: number | null;
  readonly volume24hUsd: number | null;
  readonly sparkline: readonly number[];
}

/** Projeção wire-safe compartilhada por tRPC e GraphQL; nullable nunca depende de JSON omitir undefined. */
export const publicMarketQuotesFixture: readonly PublicMarketQuoteFixture[] =
  marketQuotesFixture.map((quote) => ({
    ...quote,
    marketCapUsd: quote.marketCapUsd ?? null,
    volume24hUsd: quote.volume24hUsd ?? null,
  }));

/**
 * Replay curto e cíclico para o gateway mock. A sequência fixa permite testar atualização ao vivo sem aleatoriedade.
 */
export const marketTicksFixture: readonly MarketTickFixture[] = [
  { symbol: 'BTC', priceUsd: 97_438.12, emittedAt: '2026-12-04T12:00:01.000Z' },
  { symbol: 'ETH', priceUsd: 3_647.9, emittedAt: '2026-12-04T12:00:02.000Z' },
  { symbol: 'SOL', priceUsd: 219.06, emittedAt: '2026-12-04T12:00:03.000Z' },
  { symbol: 'XRP', priceUsd: 2.3, emittedAt: '2026-12-04T12:00:04.000Z' },
  { symbol: 'BTC', priceUsd: 97_401.45, emittedAt: '2026-12-04T12:00:05.000Z' },
  { symbol: 'ETH', priceUsd: 3_641.77, emittedAt: '2026-12-04T12:00:06.000Z' },
];
