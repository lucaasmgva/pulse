/**
 * @arquivo  apps/web/src/lib/market/symbols.ts
 * @resumo   Centraliza o catálogo de símbolos que o produto permite persistir.
 * @porque   Server Actions e API pública não podem divergir na validação de domínio.
 * @modulo   M7 Mercado e dashboard
 */
import { marketQuotesFixture } from '@pulse/fixtures';

const marketSymbols = new Set(marketQuotesFixture.map((quote) => quote.symbol));

export function isKnownMarketSymbol(symbol: string): boolean {
  return marketSymbols.has(symbol);
}
