/**
 * @arquivo  apps/web/src/app/dashboard/watchlist.tsx
 * @resumo   Renderiza a watchlist pessoal com estado vazio e controles de formulário progressivos.
 * @porque   A personalização deve continuar funcional sem JavaScript cliente adicional.
 * @modulo   M7 Mercado e dashboard
 */
import type { MarketQuote } from '../../lib/market/provider';
import { addWatchlistItemAction, removeWatchlistItemAction } from './watchlist-actions';

export function Watchlist({
  quotes,
  symbols,
}: {
  readonly quotes: readonly MarketQuote[];
  readonly symbols: readonly string[];
}) {
  const watched = quotes.filter((quote) => symbols.includes(quote.symbol));
  const available = quotes.filter((quote) => !symbols.includes(quote.symbol));
  return (
    <section aria-labelledby="watchlist-title" className="watchlist">
      <div className="market-heading">
        <div>
          <p className="eyebrow">Minha lista</p>
          <h2 id="watchlist-title">Watchlist</h2>
        </div>
        <form action={addWatchlistItemAction} className="watchlist-add-form">
          <label htmlFor="watchlist-symbol">Adicionar ativo</label>
          <select defaultValue="" disabled={!available.length} id="watchlist-symbol" name="symbol">
            <option disabled value="">
              Selecione
            </option>
            {available.map((quote) => (
              <option key={quote.symbol} value={quote.symbol}>
                {quote.symbol} · {quote.name}
              </option>
            ))}
          </select>
          <button disabled={!available.length} type="submit">
            Adicionar
          </button>
        </form>
      </div>
      {!watched.length ? (
        <p className="empty-state">
          Sua watchlist está vazia. Adicione um ativo para acompanhá-lo aqui.
        </p>
      ) : null}
      {watched.length ? (
        <ul className="watchlist-items">
          {watched.map((quote) => (
            <li key={quote.symbol}>
              <span>
                <strong>{quote.symbol}</strong> · {quote.name}
              </span>
              <form action={removeWatchlistItemAction}>
                <input name="symbol" type="hidden" value={quote.symbol} />
                <button type="submit">Remover</button>
              </form>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
