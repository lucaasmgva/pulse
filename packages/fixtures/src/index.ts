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

export interface DailyCandleFixture {
  readonly time: string;
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
  readonly volume: number;
}

export interface DailyPriceFixture {
  readonly date: string;
  readonly value: number;
}

export interface SimulationMarketFixture {
  readonly pricesUsdBySymbol: Readonly<Record<string, readonly DailyPriceFixture[]>>;
  readonly usdToBrl: readonly DailyPriceFixture[];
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

function roundMarketValue(value: number): number {
  return Number(value.toFixed(value >= 100 ? 2 : 4));
}

/**
 * Gera 180 candles diários fechados em UTC para detalhes e indicadores sem depender de uma API.
 * A série termina no preço do snapshot e usa somente símbolo, seed e índice, portanto é reproduzível.
 */
export function createDailyCandlesFixture(symbol: string): readonly DailyCandleFixture[] {
  const quote = marketQuotesFixture.find((candidate) => candidate.symbol === symbol.toUpperCase());
  if (quote?.kind !== 'crypto') return [];
  const symbolSeed = [...quote.symbol].reduce(
    (total, character) => total + character.charCodeAt(0),
    0,
  );
  const start = Date.UTC(2026, 5, 8);
  let previousClose = quote.priceUsd / (1 + quote.change24hPercent / 100 + 0.08);
  const candles = Array.from({ length: 180 }, (_, index): DailyCandleFixture => {
    const cycle = Math.sin((symbolSeed + index) / 9) * 0.012;
    const noise = (seededUnit(symbolSeed * 31 + index) - 0.5) * 0.035;
    const drift = quote.change24hPercent / 100 / 180;
    const open = previousClose;
    const close = index === 179 ? quote.priceUsd : open * (1 + drift + cycle + noise);
    const wick = 0.004 + seededUnit(symbolSeed * 47 + index) * 0.018;
    const high = Math.max(open, close) * (1 + wick);
    const low = Math.max(0.0001, Math.min(open, close) * (1 - wick * 0.9));
    const volumeBase = quote.volume24hUsd ?? quote.priceUsd * 20_000_000;
    const volume = volumeBase * (0.62 + seededUnit(symbolSeed * 59 + index) * 0.76);
    previousClose = close;
    return {
      time: new Date(start + index * 86_400_000).toISOString().slice(0, 10),
      open: roundMarketValue(open),
      high: roundMarketValue(high),
      low: roundMarketValue(low),
      close: roundMarketValue(close),
      volume: Math.round(volume),
    };
  });
  return candles;
}

const simulationSymbols = [
  'BTC',
  'ETH',
  'SOL',
  'XRP',
  'P001',
  'P002',
  'P003',
  'P004',
  'P005',
  'P006',
] as const;

function createDateRange(startDate: string, endDate: string): readonly string[] {
  const start = Date.parse(`${startDate}T00:00:00.000Z`);
  const end = Date.parse(`${endDate}T00:00:00.000Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return [];
  return Array.from({ length: Math.floor((end - start) / 86_400_000) + 1 }, (_, index) =>
    new Date(start + index * 86_400_000).toISOString().slice(0, 10),
  );
}

/**
 * Histórico longo sintético para a Máquina do Tempo. Ele é gerado sob demanda para manter o
 * repositório pequeno, mas usa seed fixa e datas UTC, portanto é idêntico em toda execução.
 */
export function createSimulationMarketFixture(
  startDate = '2017-01-01',
  endDate = '2026-12-04',
): SimulationMarketFixture {
  const dates = createDateRange(startDate, endDate);
  const pricesUsdBySymbol = Object.fromEntries(
    simulationSymbols.map((symbol, symbolIndex) => {
      const quote = marketQuotesFixture.find((candidate) => candidate.symbol === symbol);
      const finalPrice = quote?.priceUsd ?? 1;
      const initialPrice = finalPrice / (2.2 + symbolIndex * 0.18);
      let price = initialPrice;
      const series = dates.map((date, dayIndex): DailyPriceFixture => {
        if (dayIndex > 0) {
          const trend = Math.log(finalPrice / initialPrice) / Math.max(1, dates.length - 1);
          const cycle = Math.sin((dayIndex + symbolIndex * 19) / 37) * 0.006;
          const noise = (seededUnit(symbolIndex * 10_000 + dayIndex) - 0.5) * 0.025;
          price = Math.max(0.0001, price * Math.exp(trend + cycle + noise));
        }
        return { date, value: Number(price.toFixed(price >= 100 ? 2 : 6)) };
      });
      return [symbol, series] as const;
    }),
  );
  const usdToBrl = dates.map(
    (date, dayIndex): DailyPriceFixture => ({
      date,
      value: Number(
        (
          3.2 +
          dayIndex * 0.00062 +
          Math.sin(dayIndex / 61) * 0.16 +
          seededUnit(90_000 + dayIndex) * 0.04
        ).toFixed(4),
      ),
    }),
  );
  return { pricesUsdBySymbol, usdToBrl };
}
