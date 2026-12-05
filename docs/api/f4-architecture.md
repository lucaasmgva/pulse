# F4 — Fronteiras de API

## tRPC interno

Endpoint: `/api/trpc` no app web.

- `market.list`: comparação didática com o contrato público.
- `portfolio.wallets`, `portfolio.byId`, `portfolio.create`, `portfolio.upsertHolding` e `portfolio.removeHolding`: sessão obrigatória e ownership aplicado nas queries Drizzle.
- `alerts.list`, `alerts.create`, `alerts.update` e `alerts.remove`: sessão obrigatória, validação Zod e catálogo de símbolos compartilhado.
- `admin.users` e `admin.auditLogs`: papel `ADMIN` obrigatório e projeções sem credenciais/tokens.

O pacote `@pulse/api-trpc` não importa Next.js nem Drizzle. O app injeta sessão Better Auth e serviços de domínio no contexto.

## GraphQL público

Endpoint local: `http://localhost:4000/graphql`.

- `market`: catálogo público determinístico.
- `publicScenarios`: galeria de cenários publicados, lida via Prisma.
- Profundidade máxima: 6.
- Complexidade máxima: 200; máximo de 500 nós sintáticos.
- Batching limitado a 5 operações e body limitado a 100 KB.

`@pulse/api-gql-client` gera `TypedDocumentNode` com GraphQL Code Generator. A tela `/api-comparison` usa o mesmo `MarketDocument` em urql e Apollo Client.

## REST restrito

- `GET /api/health`: readiness/liveness do app web.
- Webhooks e imagem OG poderão usar REST quando forem implementados.
- Better Auth mantém seus handlers HTTP próprios em `/api/auth/*`; eles pertencem ao protocolo da biblioteca de autenticação, não à API de domínio.

Os antigos endpoints de domínio `/api/v1/*` foram removidos após a migração porque não tinham consumidores. Suas camadas Drizzle, migrations, validadores e testes de persistência continuam sendo reutilizados pelo tRPC e GraphQL.
