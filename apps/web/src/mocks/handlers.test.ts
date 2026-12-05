/** @arquivo apps/web/src/mocks/handlers.test.ts @resumo Prova interceptação MSW nos três protocolos da F4. @modulo M8 Camada de API */

import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { apiHandlers } from './handlers';

const server = setupServer(...apiHandlers);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('MSW API handlers', () => {
  it('intercepta REST health e tRPC', async () => {
    const health = await fetch('http://localhost/api/health').then((response) => response.json());
    const trpc = await fetch('http://localhost/api/trpc/market.list').then((response) =>
      response.json(),
    );
    expect(health).toMatchObject({ status: 'ok' });
    expect(trpc.result.data).toHaveLength(500);
  });

  it('intercepta a operação GraphQL gerada', async () => {
    const response = await fetch('http://localhost:4000/graphql', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query: 'query Market { market { symbol } }' }),
    });
    const result = await response.json();
    expect(result.data.market).toHaveLength(500);
  });
});
