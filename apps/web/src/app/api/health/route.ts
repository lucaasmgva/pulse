/** @arquivo apps/web/src/app/api/health/route.ts @resumo Mantém health check no escopo REST autorizado. @modulo M8 Camada de API */
export function GET() {
  return Response.json(
    { status: 'ok', service: 'pulse-web' },
    { headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } },
  );
}
