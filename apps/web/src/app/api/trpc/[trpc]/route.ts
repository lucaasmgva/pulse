/** @arquivo apps/web/src/app/api/trpc/[trpc]/route.ts @resumo Expõe o router interno pelo Fetch adapter tRPC. @modulo M8 Camada de API */
import { appRouter } from '@pulse/api-trpc';
import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import { createTrpcContext } from '../../../../lib/trpc/context';

function handler(request: Request) {
  return fetchRequestHandler({
    endpoint: '/api/trpc',
    req: request,
    router: appRouter,
    createContext: createTrpcContext,
  });
}

export { handler as GET, handler as POST };
