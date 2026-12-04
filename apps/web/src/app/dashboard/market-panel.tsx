/** @arquivo apps/web/src/app/dashboard/market-panel.tsx @resumo Resolve os dados da área de mercado dentro da fronteira Suspense do dashboard. @porque Watchlist e cotações devem aguardar o provider sem bloquear o shell autenticado. @modulo M7 Mercado e dashboard */
import { getMarketSnapshot } from '../../lib/market/market-data';
import { getWatchlistSymbols } from '../../lib/market/watchlist';
import { MarketOverview } from './market-overview';
import { Watchlist } from './watchlist';

export async function MarketPanel({ userId }: { readonly userId: string }) {
  const [marketSnapshot, watchlistSymbols] = await Promise.all([
    getMarketSnapshot(),
    getWatchlistSymbols(userId),
  ]);
  return (
    <>
      <MarketOverview snapshot={marketSnapshot} watchlistSymbols={watchlistSymbols} />
      <Watchlist quotes={marketSnapshot.quotes} symbols={watchlistSymbols} />
    </>
  );
}
