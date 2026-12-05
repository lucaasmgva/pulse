/** @arquivo apps/gql-api/src/schema.ts @resumo Define o contrato GraphQL público de mercado e galeria. @modulo M8 Camada de API */
import { publicMarketQuotesFixture } from '@pulse/fixtures';
import { createSchema } from 'graphql-yoga';
import type { PrismaClient } from '../generated/prisma/client.js';

export interface GraphqlContext {
  readonly prisma: Pick<PrismaClient, 'scenario'>;
}

export const schema = createSchema<GraphqlContext>({
  typeDefs: /* GraphQL */ `
    type MarketQuote {
      symbol: ID!
      name: String!
      kind: String!
      priceUsd: Float!
      change24hPercent: Float!
      marketCapUsd: Float
      volume24hUsd: Float
      sparkline: [Float!]!
    }

    type ScenarioAuthor { name: String! }
    type ScenarioAllocation { symbol: ID!, allocationPercent: Float! }
    type ScenarioPayload {
      initialCapitalUsd: Float!
      horizonDays: Int!
      allocations: [ScenarioAllocation!]!
    }
    type PublicScenario {
      id: ID!
      name: String!
      payload: ScenarioPayload!
      createdAt: String!
      author: ScenarioAuthor!
    }
    type Query {
      market: [MarketQuote!]!
      publicScenarios(limit: Int = 20): [PublicScenario!]!
    }
  `,
  resolvers: {
    Query: {
      market: () => publicMarketQuotesFixture,
      publicScenarios: async (_root, args: { limit?: number }, context) => {
        const limit = Math.min(Math.max(args.limit ?? 20, 1), 100);
        return context.prisma.scenario.findMany({
          where: { published: true },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: limit,
          select: {
            id: true,
            name: true,
            payload: true,
            createdAt: true,
            author: { select: { name: true } },
          },
        });
      },
    },
    PublicScenario: {
      createdAt: (scenario: { createdAt: Date }) => scenario.createdAt.toISOString(),
    },
  },
});
