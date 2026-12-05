# PROGRESS

## Estado atual

Última sessão concluída: F07-B | Próxima: F08-A

## Fases

- [x] F00 [x] F01 [x] F02 [x] F03 [x] F04 [x] F05 [x] F06 [x] F07
- [ ] F08 [ ] F10 [ ] F11 [ ] F15 [ ] F16 [ ] F17 [ ] F18 [ ] F19 [ ] F14 [ ] F20
- Laboratório posterior: [ ] F09 [ ] F12 [ ] F13

## Comandos que funcionam

`pnpm verify` | `pnpm dev` | `pnpm --filter @pulse/simulation test:coverage` |
`pnpm --filter @pulse/simulation benchmark`

## Divergências do contrato (código real vs prompt mestre v2)

- A F7 real publica `simulatePortfolio(input)` com `initialValueBrl`, `allocations` em percentuais,
  `DatedValue.value`, `rebalancePolicy` e `feePercent`. O resultado inclui métricas USD/BRL, taxas e
  eventos discriminados. Pela regra da v2, esse contrato real vence e será consumido pela F8 sem
  reescrever a fase concluída.
- As rotas atuais ainda não possuem prefixo `[locale]`; a migração completa pertence à F17. A F08-A
  usará a estrutura vigente e não fará refatoração antecipada de i18n.

## Decisões que afetam outras fases

- Redux Toolkit é reservado à timeline/time-travel do replay e será introduzido na F08-A.
- A F08-A reutilizará um Worker persistente; criação por interação distorceria o benchmark da F7.
- Compartilhamento por URL, persistência de cenário, SSR `/s/[slug]`, OG e Motion pertencem à F08-B.

## Pendências honestas gerais

- O formato histórico abaixo antecede a v2 e é mantido para não apagar rastreabilidade. Novas sessões
  devem atualizar primeiro este resumo canônico e depois acrescentar detalhes à fase correspondente.
- `F01b` não existiu como sessão nomeada; os itens de fechamento devem ser auditados separadamente sem
  reabrir F0/F1 ou bloquear F08-A, salvo se um requisito ausente bloquear o gate atual.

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

- **Status:** concluída e validada localmente em 4 de dezembro de 2026.
- O REST paralelo de domínio foi reconhecido como desvio e removido após auditoria confirmar ausência de consumidores. REST fica restrito a `GET /api/health`, futuros webhooks e imagem OG; Better Auth mantém os handlers HTTP próprios exigidos pela biblioteca.
- `@pulse/api-trpc` expõe mercado comparativo, carteiras/holdings, alertas e administração. Procedures protegidas derivam identidade/papel da sessão Better Auth; serviços Drizzle são injetados pelo app e preservam ownership nas predicates SQL.
- `@pulse/gql-api` usa GraphQL Yoga 6 e Prisma 7 para mercado e galeria pública de cenários publicados. A API limita profundidade (6), complexidade (200), nós (500), batching (5) e body (100 KB).
- `@pulse/api-gql-client` usa GraphQL Code Generator/client preset e publica `TypedDocumentNode`. A tela `/api-comparison` executa o mesmo `MarketDocument` com urql e Apollo Client.
- MSW 3 possui handlers REST, tRPC e GraphQL. O teste de contrato cruzado confirma dados idênticos de mercado por tRPC e GraphQL; testes separados rejeitam queries por complexidade e profundidade.
- ADR `0002-trpc-graphql-rest.md` registra a decisão e `docs/api/f4-architecture.md` documenta os contratos vigentes.
- As migrations `0005`–`0009`, validadores e integrações PostgreSQL produzidos durante o desvio REST foram preservados como infraestrutura reutilizável.
- Gates integrais passaram após a remoção REST: `pnpm lint`, `pnpm typecheck`, `pnpm test` e `pnpm build`, todos com 12/12 pacotes do workspace concluídos. A suíte web passou com 15 arquivos/23 testes; tRPC com 3 testes; GraphQL com 2 arquivos/4 testes, além das suítes existentes dos demais pacotes.
- O build Next lista apenas `/api/auth/[...all]`, `/api/health` e `/api/trpc/[trpc]` sob `/api`; nenhuma rota `/api/v1/*` permanece. `docker compose build gql-api` concluiu e o contêiner `pulse-gql-api-1` iniciou em `localhost:4000`.
- Smokes reais passaram: web `GET /api/health` retornou `status=ok`; tRPC `market.list` retornou os 500 ativos determinísticos começando por BTC; Yoga `GET /health` retornou HTTP 200; GraphQL `{ market { symbol } }` retornou os mesmos 500 ativos começando por BTC.
- `git diff --check` passou. O Prisma Client continua ignorado e regenerado pelos scripts; os documentos `TypedDocumentNode` do cliente GraphQL são gerados de forma reproduzível e versionados com o pacote.

## Pendências honestas — F4

- Administração permanece somente leitura; alteração de papel, suspensão e revogação exigem reautenticação, proteção do último admin e auditoria dedicada.
- A API de alertas persiste regras, mas o worker de avaliação de preços, o histórico de disparos e a entrega de notificações pertencem a uma fase de processamento/observabilidade posterior.
- A galeria GraphQL publica premissas, mas o motor de projeção financeira pertence a fase posterior.
- A imagem local `pulse-gql-api` ficou com aproximadamente 1,64 GB porque o estágio runner copia o `node_modules` completo do workspace. Isso não bloqueia o contrato F4, mas um prune/deploy dedicado do pnpm deve reduzir a imagem antes de produção.

## F5 — Detalhe da moeda

- **Status:** concluída e validada localmente em 4 de dezembro de 2026.
- `/coins/[symbol]` publica o detalhe como página direta pública com ISR de uma hora. BTC, ETH, SOL e XRP são prerenderizados; os demais criptoativos sintéticos válidos são gerados sob demanda. Índices e símbolos inexistentes retornam 404.
- O dashboard transforma os símbolos cripto em links e usa o slot paralelo `@modal` com `(..)coins/[symbol]`: navegação client-side abre o mesmo conteúdo como modal, enquanto refresh/URL compartilhada renderiza a página completa.
- `@pulse/fixtures` gera 180 candles diários UTC determinísticos por criptoativo, terminando no preço do snapshot. O gráfico usa `lightweight-charts@5.3.0` com candles, volume em pane separado, média móvel de 20 dias, RSI de 14 dias e Bandas de Bollinger.
- Jotai 3 mantém os três indicadores ligados/desligados em átomos independentes e Provider local. A matemática dos indicadores fica em funções puras cobertas por testes de alinhamento, faixa e ordenação.
- Ajuda dos indicadores usa Popover API nativa e CSS anchor positioning com fallback. Cards e cabeçalho respondem ao contêiner, não ao viewport, por container queries.
- A alternativa acessível contém os mesmos 180 candles em tabela HTML navegável por teclado. O canvas permanece decorativo para tecnologia assistiva, com leitura textual do crosshair e link visível de atribuição ao TradingView.
- O smoke Playwright `pnpm --filter @pulse/web smoke:coin` validou página direta HTTP 200, cache ISR `HIT`, login real, abertura modal mantendo `/coins/btc` e fechamento por Escape restaurando `/dashboard`.
- Lighthouse 13.7.0 em Chrome headless/produção registrou performance 100, acessibilidade 100, LCP 0,9 s e CLS 0 na página `/coins/btc`.
- Gates integrais passaram sequencialmente: `pnpm lint`, `pnpm typecheck`, `pnpm test` e `pnpm build`, todos em 12/12 pacotes. A suíte web passou com 17 arquivos/28 testes; `git diff --check` passou.

## Pendências honestas — F5

- A série histórica é sintética e diária; integração OHLCV real e seleção de período/timeframe devem entrar atrás de um provider sem remover o fallback determinístico.
- O modal move foco para o botão de fechar e aceita Escape/backdrop, mas um focus trap completo deve ser considerado se ações interativas adicionais forem incorporadas no futuro.

## Próxima fase autorizável

F6 — Carteira e alertas, somente após aceite da F5.

## F6 — Carteira e alertas

- **Status:** concluída e validada localmente em 4 de dezembro de 2026.
- As rotas protegidas `/portfolio`, `/portfolio/[walletId]` e `/alerts` usam sessão Better Auth no RSC e também estão cobertas pelo proxy do Next.
- Carteiras e posições possuem criação, edição e remoção. React Hook Form + Zod validam criação de carteira e upsert de posição; TanStack Query mantém dados remotos e aplica snapshots com rollback em erro nas mutations otimistas.
- Métricas puras calculam valor, custo, lucro/prejuízo absoluto e percentual e alocação. A visualização usa Recharts Treemap e a tabela de posições combina TanStack Table 9 com TanStack Virtual.
- A otimização didática de peso igual calcula deltas de rebalanceamento sem executar ordens e é apresentada explicitamente como não recomendação financeira.
- Alertas permitem criar, editar símbolo/condição/limite/status e remover. A tela usa `useActionState` para persistência por Server Action e `useOptimistic` para projeção/rollback; Jotai mantém somente o filtro local de alertas ativos.
- O evaluator persiste o último preço avaliado e dispara somente em cruzamentos `ABOVE`/`BELOW`. Cada disparo cria `alert_events` e duas entradas idempotentes na `notification_outbox` (`PUSH` e `EMAIL`).
- Push local usa Service Worker e permissão explícita do navegador. O provider mock é persistido em `push_subscriptions`; nenhuma credencial externa é necessária. FCM real não foi instalado porque o requisito aceita mock e adicionar o SDK sem uso aumentaria a superfície de supply chain.
- E-mail transacional é entregue por SMTP ao Mailpit. O despachante persiste `DELIVERED`/`FAILED`, número de tentativas, erro e horário; a API do Mailpit confirmou três mensagens reais de alerta durante a integração.
- A migration `0010_portfolio_alert_delivery` adiciona estado de avaliação, subscriptions e outbox. Ownership permanece nas predicates SQL e o tick tRPC/Server Action só avalia alertas do usuário autenticado.
- Testes adicionados cobrem métricas, rebalanceamento, cruzamentos, projeção otimista sem mutar o snapshot de rollback, ownership, CRUD, evento, outbox e entrega SMTP. A suíte web passou com 20 arquivos/31 testes.
- O smoke Chrome/Playwright `pnpm --filter @pulse/web smoke:f6` criou/editou/removeu carteira e posição, criou/editou/disparou/removeu alerta, verificou evento e duas entregas, e removeu sua conta temporária no `finally`.
- Validações da fase: `pnpm lint`, `pnpm typecheck`, `pnpm test` e `pnpm build` passaram em 12/12 pacotes; a suíte web terminou com 20 arquivos/31 testes. O smoke F6 também passou e o build lista `/portfolio`, `/portfolio/[walletId]` e `/alerts` como rotas dinâmicas protegidas.

## Pendências honestas — F6

- O disparo de aceite é manual por tick mock e determinístico. Um scheduler/worker contínuo, concorrência distribuída, retries com backoff e dead-letter queue são requisitos de produção futuros, não foram simulados como já existentes.
- O push real FCM permanece opcional por ambiente; o fluxo local validado usa Service Worker + provider mock persistido. A F16 ampliará PWA/cache offline/fila de ações.
- A tabela usa a camada oficial `@tanstack/react-table/legacy` da versão 9 para preservar tipagem estável durante a migração da API v8; uma futura limpeza pode adotar integralmente `tableFeatures()` quando a API v9 estabilizar no projeto.
- Histórico de mercado global desde 2020 continua inexistente e será necessário para a F7; a F6 usa somente o snapshot determinístico vigente.

## Próxima fase autorizável

F7 — Motor da Máquina do Tempo, somente após aceite da F6.

## F7 — Motor da Máquina do Tempo

- **Status:** concluída e validada localmente em 4 de dezembro de 2026.
- Criado `@pulse/simulation`, pacote TypeScript puro, sem React, rede, relógio de runtime ou efeitos colaterais. O contrato recebe aporte em BRL, alocações, intervalo civil UTC, preços diários em USD, USD/BRL, política de rebalanceamento e taxa opcional.
- O motor devolve série diária em USD/BRL, retorno acumulado, drawdown máximo, baseline “ficar em dólar”, taxas e eventos discriminados para o replay. Nenhuma ordem real, spread ou imposto é inventado; os resultados são simulação educacional e não recomendação financeira.
- Séries são normalizadas por data e preenchidas por forward-fill, inclusive com o último ponto anterior ao início. Ativo sem histórico mantém sua parcela em caixa USD e é comprado no primeiro dia disponível, com eventos `DEFERRED_ALLOCATION`/`DEFERRED_INVESTED`.
- Rebalanceamentos `monthly` e `quarterly` ocorrem no primeiro dia da nova competência; ativos ainda indisponíveis preservam o peso-alvo em caixa. A taxa incide nas compras iniciais/diferidas e no turnover negociado de cada rebalanceamento.
- Datas aceitas são exclusivamente dias civis `YYYY-MM-DD` em UTC. Timestamps com offset são rejeitados, evitando que mudança de fuso/DST altere o dia simulado.
- `@pulse/fixtures` agora gera sob demanda dez históricos sintéticos determinísticos e USD/BRL de 2017 a 2026, com seed fixa, sem armazenar milhares de linhas estáticas nem exigir chave externa.
- A ponte de Web Worker usa `postMessage` tipado, correlação por ID, cleanup de listeners e erros serializáveis. O benchmark executa a carga em `worker_threads`, equivalente verificável do isolamento usado pelo Web Worker no navegador.
- A suíte F7 passou com 38 testes e cobertura de 100% em statements, linhas e funções e 95,49% em branches. Os casos cobrem ausência de histórico, forward-fill, séries fora de ordem, rebalanceamentos, taxa, intervalo de um dia, pesos inválidos, calendário UTC/anos bissextos/fusos, drawdown e protocolo do Worker.
- Benchmark local de 3.625 dias × 10 moedas, com três aquecimentos e dez medições dentro do worker. Três execuções finais tiveram piores amostras de 12,78 ms, 33,18 ms e 19,54 ms, todas abaixo do limite de 50 ms. O round-trip inclui criação da thread, geração das fixtures, aquecimento e todas as medições, portanto não representa uma única simulação.
- Gates integrais passaram em 13/13 pacotes: `pnpm lint`, `pnpm typecheck`, `pnpm test` e `pnpm build`.

## Pendências honestas — F7

- Os históricos são sintéticos e servem ao modo mock-first. Um provider histórico real futuro deve preservar o mesmo contrato, normalização UTC e fallback determinístico.
- A F7 entrega motor, eventos e Worker, mas não cria slider, reprodução ou Redux Toolkit; esses elementos pertencem explicitamente à F8.
- O benchmark mede o Node `worker_threads` local em Windows/Node 26. O navegador terá custo de startup diferente; a UI da F8 deve reutilizar um Worker persistente em vez de criar uma thread por interação.

## Próxima fase autorizável

F8 — UI do replay, somente após aceite da F7.
