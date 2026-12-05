# @pulse/gql-api

API pública GraphQL Yoga do Pulse. Mercado usa fixtures determinísticas por padrão; cenários publicados são lidos via Prisma no PostgreSQL compartilhado.

## Comandos

- `pnpm --filter @pulse/gql-api dev`
- `pnpm --filter @pulse/gql-api test`
- `pnpm --filter @pulse/gql-api build`

## O que estudar aqui

Schema-first GraphQL, Prisma 7 com driver adapter, limites de profundidade/complexidade e contratos públicos independentes do app Next.js.
