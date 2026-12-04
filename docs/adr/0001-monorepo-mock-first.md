# ADR 0001 — Monorepo pnpm/Turborepo com execução mock-first

- **Status:** Aceito
- **Data:** 2026-12-04

## Contexto

O Pulse reúne múltiplos apps, bibliotecas de domínio e integrações externas. O primeiro clone precisa funcionar sem credenciais nem serviços SaaS. Ao mesmo tempo, o projeto é material didático e deve explicitar escolhas modernas.

## Decisão

Usar pnpm workspaces para o grafo de pacotes e Turborepo para orquestrar `lint`, `typecheck`, `test` e `build`. O repositório é ESM, TypeScript estrito, formatado/lintado por Biome e protegido localmente por Husky + lint-staged + Conventional Commits. Cada integração futura terá adaptadores `mock` e `real`; a seleção é centralizada e `MOCK_MODE=true` é o padrão.

Postgres e Redis são fornecidos por Docker Compose, com healthchecks, para que futuras fases tenham dependências locais reproduzíveis.

## Alternativas consideradas

1. **npm workspaces sem orquestrador:** menos ferramentas, mas perde cache, grafo e execução paralela didáticos.
2. **Nx como orquestrador principal:** será comparado na F15; não é a escolha principal para evitar duas plataformas de build no início.
3. **Apenas serviços reais:** impede boot sem chaves e torna testes/demos instáveis.
4. **Mocks espalhados por app:** aumenta divergência e não cria contrato compartilhado.

## Trade-offs

- Há custo inicial de configuração e mais arquivos que um único app.
- Mock-first exige manter fixtures compatíveis com adaptadores reais.
- Imagens de banco aumentam o primeiro `docker compose up`, mas eliminam instalação local de servidores.

## Escolha pragmática em produção

Num produto pequeno de uma única equipe, um app único com um banco gerenciado e menos pacotes pode ser preferível. Aqui, o monorepo explícito é **DIDÁTICO** e prepara os módulos planejados.
