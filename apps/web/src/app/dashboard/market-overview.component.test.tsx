// @vitest-environment jsdom
/**
 * @arquivo  apps/web/src/app/dashboard/market-overview.component.test.tsx
 * @resumo   Exercita estados público, fallback e SSE do resumo de mercado no DOM.
 * @porque   O contrato visual deve permanecer correto quando HTTP externo falha ou o feed entrega ticks inválidos/válidos.
 * @modulo   M3 Dados ao vivo
 */
import { marketQuotesFixture } from '@pulse/fixtures';
import { render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CoinGeckoMarketDataProvider } from '../../lib/market/coingecko-provider';
import { useLiveMarketStore } from '../../lib/market/live-store';
import { createMarketSnapshotReader } from '../../lib/market/market-data';
import type { MarketSnapshot } from '../../lib/market/provider';
import { MarketOverview } from './market-overview';

vi.mock('./virtual-market-list', () => ({
  VirtualMarketList: () => <div data-testid="virtual-market-list" />,
}));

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
const server = setupServer(
  http.get('https://api.coingecko.com/api/v3/coins/markets', () => HttpResponse.json(coins)),
  http.get('https://api.coingecko.com/api/v3/global', () => HttpResponse.json(global)),
);

class TestEventSource {
  static instances: TestEventSource[] = [];
  onopen: ((event: Event) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  readonly listeners = new Map<string, (event: Event) => void>();
  closed = false;
  constructor(readonly url: string) {
    TestEventSource.instances.push(this);
  }
  addEventListener(type: string, listener: (event: Event) => void) {
    this.listeners.set(type, listener);
  }
  close() {
    this.closed = true;
  }
  open() {
    this.onopen?.(new Event('open'));
  }
  error() {
    this.onerror?.(new Event('error'));
  }
  tick(data: string) {
    this.listeners.get('market.tick')?.(new MessageEvent('market.tick', { data }));
  }
}

const fallbackSnapshot: MarketSnapshot = {
  quotes: marketQuotesFixture,
  observedAt: new Date('2026-12-04T12:00:00.000Z'),
  source: 'mock',
  isDelayed: true,
};

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
beforeEach(() => {
  TestEventSource.instances = [];
  useLiveMarketStore.setState({ connection: 'connecting', ticks: {} });
  vi.stubGlobal('EventSource', TestEventSource);
});

describe('MarketOverview', () => {
  it('renders an MSW-backed public snapshot and disables the mock SSE feed', async () => {
    const getSnapshot = createMarketSnapshotReader(new CoinGeckoMarketDataProvider('test-key'), {
      getSnapshot: vi.fn().mockResolvedValue(fallbackSnapshot),
    });
    const snapshot = await getSnapshot();
    render(<MarketOverview snapshot={snapshot} watchlistSymbols={['BTC']} />);
    expect(await screen.findByText(/Dados públicos de mercado/)).toBeTruthy();
    expect(screen.getByText(/feed ao vivo mock desativado para dados públicos/)).toBeTruthy();
    expect(screen.getByLabelText('Preço de BTC')).toHaveTextContent('$100,000.00');
    expect(TestEventSource.instances).toHaveLength(0);
  });

  it('discloses fallback after an MSW upstream failure', async () => {
    server.use(
      http.get(
        'https://api.coingecko.com/api/v3/coins/markets',
        () => new HttpResponse(null, { status: 429 }),
      ),
    );
    const getSnapshot = createMarketSnapshotReader(new CoinGeckoMarketDataProvider('test-key'), {
      getSnapshot: vi.fn().mockResolvedValue(fallbackSnapshot),
    });
    render(<MarketOverview snapshot={await getSnapshot()} watchlistSymbols={[]} />);
    expect(
      await screen.findByText(/Dados públicos indisponíveis · snapshot sintético e atrasado/),
    ).toBeTruthy();
  });

  it('updates mock prices from a valid SSE tick and degrades cleanly on invalid payload/error', async () => {
    render(<MarketOverview snapshot={fallbackSnapshot} watchlistSymbols={[]} />);
    const source = TestEventSource.instances[0];
    expect(source?.url).toBe('http://localhost:3001/events');
    source?.open();
    expect(await screen.findByText(/feed ao vivo conectado/)).toBeTruthy();
    source?.tick('{not json');
    expect(screen.getByLabelText('Preço de BTC')).toHaveTextContent('$97,420.63');
    source?.tick(
      JSON.stringify({
        symbol: 'BTC',
        priceUsd: 100_001.25,
        emittedAt: '2026-12-04T12:00:01.000Z',
      }),
    );
    expect(await screen.findByText('$100,001.25')).toBeTruthy();
    source?.error();
    expect(await screen.findByText(/feed ao vivo indisponível/)).toBeTruthy();
  });
});
