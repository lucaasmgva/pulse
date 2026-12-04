/**
 * @arquivo  apps/web/src/app/api/v1/market/route.ts
 * @resumo   Expõe o snapshot de mercado normalizado no contrato REST v1.
 * @porque   Clientes externos não devem conhecer providers, chaves ou formatos de terceiros.
 * @modulo   M8 Camada de API
 */
import { apiJson } from '../../../../lib/api/http';
import { getMarketSnapshot } from '../../../../lib/market/market-data';

export const dynamic = 'force-dynamic';

export async function GET() {
  const snapshot = await getMarketSnapshot();
  return apiJson(
    {
      data: {
        quotes: snapshot.quotes,
        observedAt: snapshot.observedAt.toISOString(),
        source: snapshot.source,
        isDelayed: snapshot.isDelayed,
        ...(snapshot.cacheAgeSeconds === undefined
          ? {}
          : { cacheAgeSeconds: snapshot.cacheAgeSeconds }),
        ...(snapshot.isFallback === undefined ? {} : { isFallback: snapshot.isFallback }),
      },
      meta: { apiVersion: 'v1' },
    },
    { headers: { 'Cache-Control': 'public, max-age=30, stale-while-revalidate=30' } },
  );
}
