/**
 * @arquivo apps/web/src/app/api-comparison/graphql-comparison.tsx
 * @resumo Executa o mesmo documento tipado com urql e Apollo Client.
 * @porque A comparação deve isolar ergonomia/cache do cliente, não alterar o contrato GraphQL.
 * @modulo M8 Camada de API
 */
'use client';

import { ApolloClient, HttpLink, InMemoryCache } from '@apollo/client';
import { ApolloProvider, useQuery as useApolloQuery } from '@apollo/client/react';
import { MarketDocument } from '@pulse/api-gql-client';
import { cacheExchange, createClient, fetchExchange, Provider, useQuery } from 'urql';

const graphqlUrl = process.env.NEXT_PUBLIC_GQL_API_URL ?? 'http://localhost:4000/graphql';
const urqlClient = createClient({ url: graphqlUrl, exchanges: [cacheExchange, fetchExchange] });
const apolloClient = new ApolloClient({
  cache: new InMemoryCache(),
  link: new HttpLink({ uri: graphqlUrl }),
});

function Result({
  client,
  symbols,
  pending,
  error,
}: Readonly<{
  client: string;
  symbols: readonly string[];
  pending: boolean;
  error?: string | undefined;
}>) {
  return (
    <article className="api-client-card">
      <h2>{client}</h2>
      <p>
        {pending ? 'Consultando…' : error ? `Erro: ${error}` : `${symbols.length} ativos recebidos`}
      </p>
      <p className="mono">{symbols.slice(0, 6).join(', ') || '—'}</p>
    </article>
  );
}

function UrqlResult() {
  const [result] = useQuery({ query: MarketDocument });
  return (
    <Result
      client="urql"
      error={result.error?.message}
      pending={result.fetching}
      symbols={result.data?.market.map((quote) => quote.symbol) ?? []}
    />
  );
}

function ApolloResult() {
  const { data, error, loading } = useApolloQuery(MarketDocument);
  return (
    <Result
      client="Apollo Client"
      error={error?.message}
      pending={loading}
      symbols={data?.market.map((quote) => quote.symbol) ?? []}
    />
  );
}

export function GraphqlComparison() {
  return (
    <div className="api-client-grid">
      <Provider value={urqlClient}>
        <UrqlResult />
      </Provider>
      <ApolloProvider client={apolloClient}>
        <ApolloResult />
      </ApolloProvider>
    </div>
  );
}
