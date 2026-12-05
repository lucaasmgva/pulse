# Progresso do Pulse

## F0 — Fundação

- **Status:** implementada; aceite de Docker bloqueado pelo daemon local indisponível.
- Monorepo pnpm + Turborepo, TypeScript estrito, Biome, Husky, lint-staged, commitlint e Changesets configurados.
- Postgres e Redis definidos em Docker Compose com healthchecks.
- `@pulse/config` e `@pulse/fixtures` estabelecem os contratos testados de mock-first e determinismo.
- CI para lint, typecheck, testes e build definido.

## Pendências honestas

- A F0 ainda não inclui apps de produto; eles pertencem às fases posteriores.
- Em 4 de dezembro de 2026, `docker compose up -d` falhou antes de criar contêineres porque o pipe `dockerDesktopLinuxEngine` não existia. Inicie o Docker Desktop e repita `docker compose up -d && docker compose ps`; Postgres e Redis não foram validados neste ambiente.
- O commit `chore(foundation): bootstrap pulse monorepo` está preparado no índice, mas o Git local não tem `user.name` e `user.email`; a identidade precisa ser fornecida antes de criar o primeiro commit.

## Próxima fase autorizável

F1 — Design system e CSS Lab, somente após aceite da F0.

## F1 — Design system e CSS Lab

- **Status:** implementada e validada.
- Criados `@pulse/design-tokens` (OKLCH, temas claro/escuro/sistema/customizado), `@pulse/ui` (Tailwind v4, Radix Slot, Storybook e auditoria axe) e `@pulse/css-lab` (Vite + HTML/CSS puro).
- O CSS Lab demonstra `@layer`, nesting, `@scope`, `:has()`, container queries, subgrid, Popover API, cores modernas, `@property`, `@starting-style`, scroll timeline, `field-sizing`, tipografia numérica e propriedades lógicas/RTL.
- Acessibilidade: foco visível, skip link, `aria-live` moderado, `prefers-reduced-motion` e teste axe no pacote UI.
- Validações em 4 de dezembro de 2026: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm --filter @pulse/ui build-storybook` e `pnpm --filter @pulse/css-lab build` passaram.

## Pendências honestas — F1

- Storybook 11 compila com TypeScript 7.0.2, mas não consegue gerar tabelas automáticas de props para Controls/Docs porque o compilador 7 removeu a API usada pelo Storybook. A F1 desabilita autodocs; uma futura fase pode adotar o par de compiladores recomendado pelo Storybook se a documentação automática passar a ser requisito.
- O minificador Lightning CSS do Vite avisa sobre diretivas internas `@theme`/`@tailwind` do Tailwind v4 no build da Storybook, mas a saída é construída com sucesso. Não há impacto funcional observado nesta fase.

## Próxima fase autorizável

F2 — Dados e autenticação, somente após aceite da F1.

## F2 — Dados e autenticação

- **Status:** implementação parcial validada; login local persistido e handler HTTP Better Auth estão funcionais, mas a UI ainda não migrou integralmente para Better Auth.
- Criados `@pulse/validators` (Zod), `@pulse/db` (schema Drizzle, migration inicial e seed) e a base `@pulse/web` (Next, Server Actions, cookies HttpOnly/SameSite, RBAC, rotas protegidas e mock de cadastro/login/logout).
- O adaptador mock é em memória e permite demonstrar `USER`, `PRO` e `ADMIN` por sufixo de e-mail local.
- `MOCK_MODE=false` agora seleciona um adaptador Drizzle/Postgres persistido: cadastro com bcrypt, contas de credencial, sessões de sete dias, logout revogável e papel inicial `USER`.
- A rota HTTP oficial `/api/auth/[...all]`, a configuração `betterAuth()` com UUIDs/tabelas plurais, `nextCookies()` e a tabela `verifications` estão ativas. Em 4 de dezembro de 2026, `GET /api/auth/get-session` respondeu `200 null` sem sessão, validando o adapter Drizzle por HTTP.
- Cadastro, login, logout, dashboard e admin agora usam a sessão oficial Better Auth. O adaptador/cookie próprios (`pulse_session`) foram removidos.
- Foi adicionada a migration `0002_auth_audit`; o hook de criação de usuário Better Auth registra `SIGN_UP`, sem senha ou token. Eventos adicionais de login/logout serão ampliados em uma etapa específica de observabilidade.
- OAuth Google foi configurado condicionalmente quando `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` existem. Para o runtime do Next, as variáveis locais necessárias são sincronizadas para `apps/web/.env.local`, arquivo ignorado pelo Git.
- O `.env` local recebe `BETTER_AUTH_SECRET` aleatório (mínimo de 32 caracteres) antes de construir o app; Better Auth rejeita segredos vazios/padrão deliberadamente.
- Reset de senha local implementado com Better Auth, token de uso único em `verifications`, Mailpit SMTP/UI local, revogação de sessões após troca e páginas `/forgot-password` e `/reset-password`.
- Redis protege cadastro, login por senha e solicitação de reset por identidade/e-mail: cinco tentativas em 15 minutos (três para reset). Falha de Redis fecha o fluxo de autenticação em vez de ignorar o limitador.
- Auditoria registra `SIGN_UP`, `SIGN_IN_SUCCESS`, `SIGN_IN_FAILURE`, `SIGN_OUT`, `PASSWORD_RESET_REQUESTED` e `PASSWORD_RESET_COMPLETED` sem senha, token, link de reset ou segredo OAuth.
- Passkeys WebAuthn foram habilitadas pelo plugin oficial `@better-auth/passkey`: `rpID=localhost`, origem local Better Auth, verificação de usuário obrigatória, tela protegida `/settings/security`, cadastro/listagem/remoção e entrada por passkey em `/sign-in`.

## Pendências honestas — F2

- Em 4 de dezembro de 2026, Docker Desktop foi iniciado e Postgres 18/Redis 8 estão saudáveis em `localhost:5432`/`localhost:6379`. A migration Drizzle inicial foi aplicada com sucesso e o seed passou a carregar explicitamente o `.env` da raiz.
- A instalação pnpm completou e o Next 16 compilou, fez typecheck e gerou as sete páginas estáticas. O postinstall de `@swc/core` ainda reportou uma falha de permissões de cache do Windows antes do fallback, portanto essa particularidade de ambiente deve ser corrigida antes de depender dele em CI Windows.
- Login Google foi validado interativamente em localhost. A configuração técnica das passkeys foi validada por HTTP; a validação física com Windows Hello/dispositivo autenticador permanece necessária.

## Retomada da F2

1. Cadastrar, entrar e remover uma passkey em navegador/dispositivo compatível (Windows Hello, celular ou chave de segurança).
2. Antes de produção, trocar `rpID`/origin para o domínio HTTPS definitivo e substituir Mailpit por um provedor SMTP/transactional real.
3. Corrigir a permissão de `SWC_NATIVE_BINDING_CACHE` no Windows e repetir a instalação limpa antes da validação final `pnpm lint && pnpm typecheck && pnpm test && pnpm build`.

## F3 — Dashboard de mercado

- **Status:** concluído e validado localmente.
- Primeiro incremento implementa o contrato assíncrono `MarketDataProvider`, um provider mock e um snapshot sintético determinístico compartilhado por `@pulse/fixtures`.
- O dashboard autenticado agora exibe cards para BTC/ETH/SOL e uma tabela responsiva de ativos/índices, sempre identificados como snapshot sintético e atrasado. Nenhuma cotação externa ou recomendação financeira é apresentada.
- Watchlist persistida por usuário implementada com `watchlist_items`, unicidade por símbolo, ações autenticadas de adicionar/remover e estado vazio. Testes verificam idempotência e isolamento entre usuários.
- Estados de loading, erro e refresh implementados no dashboard: Suspense com skeleton acessível/reduced-motion, error boundary recuperável e atualização manual via `router.refresh()`.
- `MARKET_MOCK_DELAY_MS` e `MARKET_MOCK_FAIL` permitem testar localmente os estados de carregamento e erro sem uma API externa; os dados de preço seguem sendo sintéticos/determinísticos.
- Provider público opcional CoinGecko implementado atrás do mesmo contrato: timeout de oito segundos, normalização de BTC/ETH/SOL/XRP e dos índices TOTAL3/BTC.D, cache local de 60 segundos e fallback automático para fixtures em falha, ausência de chave ou quota.
- Para ativar, use `MARKET_PROVIDER=coingecko` e injete `COINGECKO_DEMO_API_KEY` apenas no servidor. O dashboard identifica dados públicos e a idade do cache; em fallback, identifica snapshot sintético e atrasado.
- O botão `Atualizar agora` agora ignora deliberadamente o cache de 60 segundos quando CoinGecko está ativo e solicita uma nova consulta ao upstream; o cache segue protegendo renderizações/navegações normais contra excesso de chamadas.
- Quando CoinGecko está configurada mas indisponível, o dashboard agora informa explicitamente que exibiu o fallback sintético/atrasado, em vez de confundir indisponibilidade externa com o modo mock configurado.
- F3.1 iniciado: criado `@pulse/ws-gateway` Node mock-first com replay determinístico de ticks, Redis pub/sub com degradação para barramento local, endpoints `/health`, SSE `/events` e WebSocket `/ws`, Dockerfile e variante Bun funcional para comparação posterior.
- O dashboard usa Zustand para manter o último tick por símbolo e consome SSE somente quando o snapshot é mock/fallback; isso preserva a consistência de snapshots CoinGecko públicos e mantém o dashboard útil se o gateway estiver desligado.
- F3.2 concluído: `@pulse/fixtures` agora fornece 500 ativos sintéticos determinísticos, incluindo séries para sparklines. O modo CoinGecko permanece deliberadamente limitado aos ativos que o provider público consulta.
- A lista de mercado usa `nuqs@2.10.3` para persistir e compartilhar os filtros `q` (busca), `kind` (tipo) e `watched` (somente watchlist) na URL, e `@tanstack/react-virtual@3.14.32` para montar somente linhas visíveis.
- A lista virtual é uma `<ul>` semântica com descrições por linha, evitando a incompatibilidade de medição entre virtualização e tabela HTML. Sparklines SVG têm alternativa textual se a série estiver ausente; linhas de watchlist usam `:has()` e também o fallback `[data-watched]`.
- Validações em 4 de dezembro de 2026: `pnpm --filter @pulse/fixtures test`, `pnpm --filter @pulse/web lint`, `pnpm --filter @pulse/web typecheck`, `pnpm --filter @pulse/web test` (14 testes) e `pnpm --filter @pulse/web build` passaram.
- F3.3 concluído: testes de componente DOM usam `@testing-library/react`, `jsdom` e `msw@3.0.8`. Eles cobrem o snapshot CoinGecko público interceptado por MSW, fallback explícito após HTTP 429 e o feed mock SSE (conexão, payload inválido, tick válido e indisponibilidade). A suíte web passou a ter 10 arquivos/17 testes.
- O gateway possui `pnpm --filter @pulse/ws-gateway benchmark`: compila, sobe cada runtime em porta dedicada com `MARKET_TICK_BUS=local`, aguarda `/health`, executa `autocannon@9.0.0` por 10 segundos/50 conexões e grava o JSON ignorado pelo Git. Em 4 de dezembro de 2026, no mesmo host Windows, Node v26.14.0 registrou 65.392 req/s médios e Bun 1.4.5 registrou 62.674 req/s médios; ambos tiveram p99 de 2 ms, zero erros e zero timeouts. É uma amostra local do endpoint `/health`, não uma conclusão geral sobre throughput SSE/WebSocket.
- O script `pnpm --filter @pulse/web measure:market` cria sessão local pelo endpoint oficial Better Auth e mede o filtro do dashboard via Chrome/Playwright. Em 4 de dezembro de 2026, o cenário autenticado registrou pior entrada Event Timing de 40 ms, nenhuma long task e 58 ms até a lista refletir a busca única. Trata-se de medição sintética local de Event Timing/atualização, não INP de campo.

## Próxima fase autorizada

F4 — Camada de API.

## F4 — Camada de API

- **Status:** em andamento; seis fatias REST versionadas implementadas e validadas.
- Criado o namespace `/api/v1` com envelopes estáveis de sucesso (`data`/`meta`) e erro (`error.code`/`error.message`), além de `X-Content-Type-Options: nosniff` nas respostas JSON.
- `GET /api/v1/market` expõe somente o snapshot normalizado do contrato de mercado. A rota não revela configuração, chaves ou formato do provider; declara cache HTTP público de 30 segundos com stale-while-revalidate.
- `GET /api/v1/watchlist`, `PUT /api/v1/watchlist/{symbol}` e `DELETE /api/v1/watchlist/{symbol}` usam exclusivamente a sessão Better Auth. O cliente não informa `userId`; inclusões e remoções são idempotentes e símbolos desconhecidos retornam `404`.
- A validação Zod de identificador de mercado e o catálogo permitido foram centralizados para manter Server Actions e API sob a mesma regra. O contrato está documentado em `docs/api/v1.md`.
- Validações em 4 de dezembro de 2026: validators (lint/typecheck/2 testes), web (lint/typecheck/11 arquivos/22 testes/build) passaram. Contra o servidor local, `GET /api/v1/market` retornou `200` com cache declarado e `GET /api/v1/watchlist` sem cookie retornou `401`.
- Segunda fatia: `GET`/`POST /api/v1/wallets`, `GET /api/v1/wallets/{walletId}` e `PUT`/`DELETE /api/v1/wallets/{walletId}/holdings/{symbol}` expõem somente carteiras e posições de simulação pertencentes à sessão. Carteiras de terceiros, UUIDs inválidos e recursos ausentes retornam o mesmo `404`; nenhuma rota aceita `userId` do cliente ou executa trading.
- A migration `0005_wallet_holdings_constraints` foi aplicada ao Postgres local em 4 de dezembro de 2026. Ela cria unicidade de nome por titular e de símbolo por carteira, tornando criação e upsert de posição seguros contra repetição concorrente. Os índices foram confirmados por `pg_indexes`.
- Validações da segunda fatia: validators têm 3 testes; web tem 12 arquivos/27 testes, lint, typecheck e build aprovados. O novo teste de integração real confirma unicidade de nome, upsert de holding, remoção e isolamento entre dois usuários.
- Terceira fatia: `GET`/`POST /api/v1/alerts` e `PATCH`/`DELETE /api/v1/alerts/{alertId}` permitem listar, criar, ativar/desativar e remover regras `ABOVE`/`BELOW`, sempre no escopo da sessão. Símbolos desconhecidos e limites negativos são rejeitados; alertas alheios retornam o mesmo `404` de recursos ausentes.
- A primeira paginação de coleção da API usa cursor opaco composto por `createdAt + id`, ordem decrescente e limite entre 1 e 100. A migration `0006_alerts_pagination` foi aplicada e o índice `(user_id, created_at DESC, id DESC)` foi confirmado no PostgreSQL local.
- Validações da terceira fatia: validators têm 4 testes; web tem 13 arquivos/31 testes, lint, typecheck e build aprovados. O teste de integração real cobre duas páginas estáveis, cursor, ativação, remoção e isolamento entre usuários.
- Quarta fatia: `GET`/`POST /api/v1/scenarios` e `GET`/`PUT`/`DELETE /api/v1/scenarios/{scenarioId}` expõem documentos de simulação privados e paginados. O payload exige capital inicial, horizonte de 1 a 3650 dias e de 1 a 50 alocações únicas que somem 100%, todas em símbolos conhecidos.
- Publicação de cenário exige papel mínimo `PRO`; usuários `USER` recebem `403`, mas continuam podendo criar cenários privados. A migration `0007_scenarios_api` garante nome único por titular e índice de cursor `(user_id, created_at DESC, id DESC)`, ambos confirmados no Postgres local.
- Validações da quarta fatia: validators têm 5 testes; web tem 14 arquivos/36 testes, lint, typecheck e build aprovados. A integração PostgreSQL cobre unicidade, duas páginas, substituição integral, remoção e isolamento entre usuários.
- Quinta fatia: `GET /api/v1/admin/users` e `GET /api/v1/admin/audit-logs` exigem papel `ADMIN`; sessões `USER` e `PRO` recebem `403`. Ambas usam cursor opaco, limite 1–100 e filtros enumerados (`role` e `event`).
- A projeção de usuários não seleciona senha, contas OAuth, tokens, sessões ou passkeys. A auditoria omite deliberadamente o `detail` livre e expõe somente identidade mínima, evento e data. A migration `0008_admin_api` foi aplicada em 4 de dezembro de 2026 e os quatro índices globais/filtrados de paginação foram confirmados no PostgreSQL.
- Validações da quinta fatia: validators têm 6 testes; web tem 15 arquivos/41 testes, todos executados com PostgreSQL real. Lint, typecheck e build dos 9 pacotes passaram, e o build reconheceu as duas novas rotas administrativas dinâmicas.
- Sexta fatia: `GET /api/v1/watchlist` e `GET /api/v1/wallets` agora aceitam `limit` entre 1 e 100 e cursor opaco `createdAt + id`. As respostas preservam `data.symbols` e `data.wallets`, acrescentando somente `meta.nextCursor`; a ordenação continua histórica (mais antigo primeiro) para não inverter o contrato v1 existente.
- A migration `0009_owned_collections_pagination` foi aplicada em 4 de dezembro de 2026. Ela substitui o índice incompleto da watchlist e cria índices `(user_id, created_at, id)` para watchlist e carteiras, ambos confirmados no PostgreSQL local. As integrações reais cobrem duas páginas e isolamento por titular.
- Validações da sexta fatia: validators mantêm 6 testes; web tem 15 arquivos/43 testes executados com PostgreSQL real. Lint, typecheck, testes e build dos 9 pacotes passaram.

## Pendências honestas — F4

- Mercado, watchlist, carteiras/holdings, alertas, cenários e administração somente leitura estão expostos; todas as coleções potencialmente crescentes da API possuem limite e paginação por cursor.
- Administração ainda não permite alterar papel, suspender contas ou revogar sessões; essas mutações exigem política de reautenticação, proteção contra remover o último admin e auditoria própria antes de serem expostas.
- A API de alertas persiste regras, mas o worker de avaliação de preços, o histórico de disparos e a entrega de notificações pertencem a uma fase de processamento/observabilidade posterior.
- Cenários persistem premissas estruturadas, mas ainda não há motor de projeção financeira nem catálogo público de cenários publicados.
- A autenticação da API nesta etapa é por cookie de sessão do aplicativo. Tokens pessoais/OAuth para integrações de terceiros não foram introduzidos.
