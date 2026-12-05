/** @arquivo apps/web/src/mocks/handlers.ts @resumo Centraliza mocks MSW para REST, GraphQL e tRPC. @modulo M8 Camada de API */
import { publicMarketQuotesFixture } from '@pulse/fixtures';
import { HttpResponse } from 'msw';
import { graphql } from 'msw/graphql';
import { http } from 'msw/http';

const publicGraphql = graphql.link('http://localhost:4000/graphql');

export const apiHandlers = [
  http.get('http://localhost/api/health', () =>
    HttpResponse.json({ status: 'ok', service: 'pulse-web' }),
  ),
  http.get('http://localhost/api/trpc/market.list', () =>
    HttpResponse.json({ result: { data: publicMarketQuotesFixture } }),
  ),
  publicGraphql.query('Market', () =>
    HttpResponse.json({ data: { market: publicMarketQuotesFixture } }),
  ),
];
