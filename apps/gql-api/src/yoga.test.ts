/** @arquivo apps/gql-api/src/yoga.test.ts @resumo Testa contrato público e rejeição de abuso GraphQL. @modulo M8 Camada de API */
import { publicMarketQuotesFixture } from '@pulse/fixtures';
import { describe, expect, it, vi } from 'vitest';
import { createPulseYoga } from './yoga.js';

const prisma = {
  scenario: {
    findMany: vi.fn(async () => []),
  },
};

async function execute(query: string) {
  const yoga = createPulseYoga({ prisma: prisma as never });
  const response = await yoga.fetch('http://localhost/graphql', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  return response.json() as Promise<{
    data?: { market?: unknown[] };
    errors?: { message: string }[];
  }>;
}

describe('GraphQL público', () => {
  it('expõe a mesma lista determinística de mercado', async () => {
    const result = await execute(
      '{ market { symbol name kind priceUsd change24hPercent marketCapUsd volume24hUsd sparkline } }',
    );
    expect(result.errors).toBeUndefined();
    expect(result.data?.market).toEqual(publicMarketQuotesFixture);
  });

  it('rejeita query abusiva por complexidade', async () => {
    const fields = Array.from({ length: 210 }, (_, index) => `q${index}: market { symbol }`).join(
      '\n',
    );
    const result = await execute(`query Abusive { ${fields} }`);
    expect(result.data).toBeUndefined();
    expect(result.errors?.[0]?.message).toMatch(/complexity/i);
  });

  it('rejeita introspecção que excede a profundidade permitida', async () => {
    const result = await execute(`{
      __type(name: "PublicScenario") {
        fields { type { ofType { ofType { ofType { ofType { ofType { name } } } } } } }
      }
    }`);
    expect(result.data).toBeUndefined();
    expect(result.errors?.[0]?.message).toMatch(/depth|nested/i);
  });
});
