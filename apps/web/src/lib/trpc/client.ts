/** @arquivo apps/web/src/lib/trpc/client.ts @resumo Cliente tRPC browser compartilhado. @modulo M9 Carteira e alertas */
'use client';

import type { AppRouter } from '@pulse/api-trpc';
import { createTRPCClient, httpBatchLink } from '@trpc/client';

export const trpcClient = createTRPCClient<AppRouter>({
  links: [httpBatchLink({ url: '/api/trpc' })],
});
