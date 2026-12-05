/** @arquivo apps/web/src/app/portfolio/[walletId]/wallet-client.tsx @resumo Treemap, tabela virtual e edição de posições. @modulo M9 Carteira e alertas */
'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import type { PublicMarketQuoteFixture } from '@pulse/fixtures';
import { holdingSchema } from '@pulse/validators';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { legacyCreateColumnHelper, useLegacyTable } from '@tanstack/react-table/legacy';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useMemo, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { ResponsiveContainer, Tooltip, Treemap } from 'recharts';
import { z } from 'zod';
import type { PortfolioMetrics } from '../../../lib/portfolio/metrics';
import { calculatePortfolioMetrics, equalWeightSuggestions } from '../../../lib/portfolio/metrics';
import { trpcClient } from '../../../lib/trpc/client';

interface WalletDetail {
  readonly id: string;
  readonly name: string;
  readonly baseCurrency: string;
  readonly createdAt: Date;
  readonly holdings: readonly {
    readonly symbol: string;
    readonly quantity: number;
    readonly averageCostUsd: number;
  }[];
}
type Position = PortfolioMetrics['positions'][number];
const formSchema = z.object({
  symbol: z.string().min(1),
  quantity: z.number().positive(),
  averageCostUsd: z.number().min(0),
});
type HoldingForm = z.infer<typeof formSchema>;
const helper = legacyCreateColumnHelper<Position>();

export function WalletClient({
  wallet,
  market,
  initialMetrics,
}: {
  readonly wallet: WalletDetail;
  readonly market: readonly PublicMarketQuoteFixture[];
  readonly initialMetrics: PortfolioMetrics;
}) {
  const queryClient = useQueryClient();
  const key = ['portfolio', wallet.id] as const;
  const prices = useMemo(
    () => new Map(market.map((quote) => [quote.symbol, quote.priceUsd])),
    [market],
  );
  const query = useQuery({
    queryKey: key,
    initialData: initialMetrics,
    queryFn: async () => {
      const detail = (await trpcClient.portfolio.byId.query(wallet.id)) as WalletDetail;
      return calculatePortfolioMetrics(
        detail.holdings.map((holding) => ({
          ...holding,
          priceUsd: prices.get(holding.symbol) ?? 0,
        })),
      );
    },
  });
  const form = useForm<HoldingForm>({
    resolver: zodResolver(formSchema),
    defaultValues: { symbol: 'BTC', quantity: 1, averageCostUsd: 0 },
  });
  const mutate = useMutation({
    mutationFn: (input: HoldingForm) =>
      trpcClient.portfolio.upsertHolding.mutate({
        walletId: wallet.id,
        symbol: input.symbol,
        holding: holdingSchema.parse(input),
      }),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<PortfolioMetrics>(key);
      const holdings = [
        ...(previous?.positions ?? []).filter((item) => item.symbol !== input.symbol),
        { ...input, priceUsd: prices.get(input.symbol) ?? 0 },
      ];
      queryClient.setQueryData(key, calculatePortfolioMetrics(holdings));
      return { previous };
    },
    onError: (_error, _input, context) => queryClient.setQueryData(key, context?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
  const remove = useMutation({
    mutationFn: (symbol: string) =>
      trpcClient.portfolio.removeHolding.mutate({ walletId: wallet.id, symbol }),
    onMutate: async (symbol) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<PortfolioMetrics>(key);
      queryClient.setQueryData(
        key,
        calculatePortfolioMetrics(
          (previous?.positions ?? []).filter((item) => item.symbol !== symbol),
        ),
      );
      return { previous };
    },
    onError: (_error, _input, context) => queryClient.setQueryData(key, context?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
  return (
    <main>
      <header className="shell">
        <div>
          <p className="eyebrow">Carteira / {wallet.baseCurrency}</p>
          <h1>{wallet.name}</h1>
        </div>
        <a href="/portfolio">Voltar</a>
      </header>
      <Metrics metrics={query.data} />
      <section className="portfolio-layout">
        <form onSubmit={form.handleSubmit((input) => mutate.mutate(input))}>
          <h2>Adicionar ou editar posição</h2>
          <label>
            Ativo
            <select {...form.register('symbol')}>
              {market
                .filter((quote) => quote.kind === 'crypto')
                .map((quote) => (
                  <option key={quote.symbol} value={quote.symbol}>
                    {quote.symbol} · {quote.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Quantidade
            <input
              {...form.register('quantity', { valueAsNumber: true })}
              inputMode="decimal"
              type="number"
              step="any"
            />
          </label>
          <label>
            Custo médio USD
            <input
              {...form.register('averageCostUsd', { valueAsNumber: true })}
              inputMode="decimal"
              type="number"
              step="any"
            />
          </label>
          <button disabled={mutate.isPending} type="submit">
            Salvar posição
          </button>
          {mutate.isError ? <p className="error">Falha ao salvar; rollback aplicado.</p> : null}
        </form>
        <AllocationTreemap positions={query.data.positions} />
      </section>
      <PositionTable
        onRemove={(symbol) => remove.mutate(symbol)}
        positions={query.data.positions}
      />
      <section>
        <h2>Otimização didática</h2>
        <p>Alvo de peso igual; não é recomendação financeira.</p>
        <ul>
          {equalWeightSuggestions(query.data).map((item) => (
            <li key={item.symbol}>
              {item.symbol}: {item.deltaUsd >= 0 ? 'adicionar' : 'reduzir'}{' '}
              {Math.abs(item.deltaUsd).toLocaleString('en-US', {
                style: 'currency',
                currency: 'USD',
              })}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

function Metrics({ metrics }: { readonly metrics: PortfolioMetrics }) {
  const money = (value: number) =>
    value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  return (
    <section className="metrics-grid">
      <article>
        <span>Valor</span>
        <strong>{money(metrics.valueUsd)}</strong>
      </article>
      <article>
        <span>Custo</span>
        <strong>{money(metrics.costUsd)}</strong>
      </article>
      <article>
        <span>P/L</span>
        <strong className={metrics.profitLossUsd >= 0 ? 'positive' : 'negative'}>
          {money(metrics.profitLossUsd)} · {metrics.profitLossPercent.toFixed(2)}%
        </strong>
      </article>
    </section>
  );
}

function AllocationTreemap({ positions }: { readonly positions: readonly Position[] }) {
  const data = positions.map((position) => ({ name: position.symbol, size: position.valueUsd }));
  return (
    <section className="portfolio-card">
      <h2>Alocação</h2>
      <div className="treemap">
        <ResponsiveContainer width="100%" height="100%">
          <Treemap data={data} dataKey="size" nameKey="name" fill="var(--pulse-accent)">
            <Tooltip />
          </Treemap>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function PositionTable({
  positions,
  onRemove,
}: {
  readonly positions: readonly Position[];
  readonly onRemove: (symbol: string) => void;
}) {
  const columns = useMemo(
    () =>
      helper.columns([
        helper.accessor('symbol', { header: 'Ativo' }),
        helper.accessor('quantity', { header: 'Quantidade' }),
        helper.accessor('priceUsd', { header: 'Preço' }),
        helper.accessor('valueUsd', { header: 'Valor' }),
        helper.accessor('allocationPercent', { header: 'Alocação' }),
        helper.accessor('profitLossUsd', { header: 'P/L' }),
        helper.display({
          id: 'actions',
          header: 'Ações',
          cell: ({ row }) => (
            <button onClick={() => onRemove(row.original.symbol)} type="button">
              Remover
            </button>
          ),
        }),
      ]),
    [onRemove],
  );
  const table = useLegacyTable({ data: [...positions], columns });
  const parent = useRef<HTMLDivElement>(null);
  const rows = table.getRowModel().rows;
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parent.current,
    estimateSize: () => 52,
    overscan: 5,
  });
  return (
    <section>
      <h2>Posições</h2>
      <div className="position-table" ref={parent}>
        <div className="position-row position-header">
          {table.getHeaderGroups()[0]?.headers.map((header) => (
            <strong key={header.id}>
              {header.isPlaceholder ? null : <table.FlexRender header={header} />}
            </strong>
          ))}
        </div>
        <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
          {virtualizer.getVirtualItems().map((virtualRow) => {
            const row = rows[virtualRow.index];
            if (!row) return null;
            return (
              <div
                className="position-row"
                key={row.id}
                style={{
                  position: 'absolute',
                  transform: `translateY(${virtualRow.start}px)`,
                  width: '100%',
                }}
              >
                {row.getVisibleCells().map((cell) => (
                  <span key={cell.id}>
                    <table.FlexRender cell={cell} />
                  </span>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
