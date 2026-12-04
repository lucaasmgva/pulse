# Guia de contribuição e estudo — Pulse

## Objetivo

Pulse é uma base didática para comparar práticas React de 2019–2021 com a plataforma web e o ecossistema de 2026. As decisões explicam trade-offs, não apenas a implementação.

## Arquitetura inicial

- pnpm workspaces organiza apps e pacotes.
- Turborepo orquestra tarefas por grafo de dependências.
- Biome padroniza o monorepo; o futuro `legacy-lab` terá ESLint + Prettier por intenção didática.
- Vitest atende pacotes modernos; Jest será reservado ao `legacy-lab`.
- Docker Compose fornece Postgres e Redis locais.

## Fluxo de contribuição

1. Copie `.env.example` para `.env`.
2. Mantenha `MOCK_MODE=true` salvo quando uma fase testar explicitamente adaptadores reais.
3. Rode as quatro validações antes de concluir uma fase.
4. Registre decisões de longo prazo em `docs/adr`.

## Leitura recomendada nesta fase

Compare o `tsconfig.base.json` com configurações permissivas comuns em projetos antigos: `noUncheckedIndexedAccess` e `exactOptionalPropertyTypes` expõem classes de erro antes do runtime.
