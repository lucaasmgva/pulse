# @pulse/db

Schema PostgreSQL e migrations Drizzle do Pulse.

## Comandos

- `pnpm --filter @pulse/db generate`: gera migration a partir do schema.
- `pnpm --filter @pulse/db migrate`: aplica migrations em `DATABASE_URL`.
- `pnpm --filter @pulse/db seed`: insere flags de desenvolvimento.

## Decisão

O modo mock não abre conexão; use os comandos acima somente com Docker/Postgres disponível.
