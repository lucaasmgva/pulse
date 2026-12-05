# AI Log — Pulse

## M0 — Sincronização do prompt mestre v2 — 4 de dezembro de 2026

- O prompt v2 foi relido antes da F08-A. As regras permanentes foram instaladas em `AGENTS.md`, `CLAUDE.md`, Copilot e Cursor; `pnpm verify` foi criado e passou em 13/13 pacotes. O contrato real da F7 e a ausência atual de prefixo `[locale]` foram registrados como divergências que não serão “corrigidas” fora de escopo.

## F7 — Motor da Máquina do Tempo — 4 de dezembro de 2026

- O pedido foi implementar somente a F7 conforme o contrato original: motor puro em TDD, datas UTC, forward-fill, caixa para ativo sem histórico, rebalanceamento, taxa, baseline em dólar, eventos, Worker, cobertura mínima de 95% e benchmark de dez anos por dez moedas abaixo de 50 ms.
- A decisão explícita foi tratar `initialValueBrl` como aporte em BRL convertido pela cotação inicial de USD/BRL. O baseline conserva a quantidade inicial de dólares; assim sua variação em BRL vem apenas do câmbio e a série USD/BRL tem função real no contrato.
- `@pulse/fixtures` foi ampliado com um gerador lazy de dez séries e câmbio entre 2017 e 2026. Isso mantém o mock determinístico e evita comitar cerca de 40 mil pontos estáticos.
- A primeira validação isolada falhou porque `@pulse/simulation` leu o `dist` antigo de `@pulse/fixtures`. O pacote compartilhado foi reconstruído antes do consumidor, repetindo o aprendizado da F4 sobre contratos de workspace publicados por `dist`.
- A revisão do rebalanceamento encontrou uma dupla contagem potencial quando um ativo ainda não tinha preço. O algoritmo passou a reservar o peso indisponível em caixa e a redistribuir somente os pesos negociáveis.
- O forward-fill inicial foi ampliado para considerar o último ponto anterior ao início da janela, regra necessária para fins de semana/feriados. Timestamps com offset são rejeitados; somente dias civis UTC entram no motor.
- A primeira execução de desempenho passou pela mediana (45,25 ms), mas teve pior amostra de 50,04 ms; uma repetição posterior também encontrou 52,36 ms. O gate não foi afrouxado: Maps e arrays temporários no loop diário foram substituídos por estado compacto por ativo, e a validação de aproximadamente 40 mil datas passou a evitar `Date.parse`/sort quando as séries já estão ordenadas.
- A ponte usa `postMessage` tipado em vez de Comlink para não adicionar runtime desnecessário. O cliente correlaciona IDs, ignora respostas alheias, remove listeners e converte falhas de domínio/transporte em Promises rejeitadas.
- `@vitest/coverage-v8@5.1.2` foi a única dependência externa adicionada, na mesma versão do Vitest instalado, porque o aceite exige um gate reproduzível de cobertura. A suíte atingiu 100% statements/linhas/funções e 95,95% branches.
- Resultado da fase: 38 testes F7, 100% statements/linhas/funções, 95,49% branches e três benchmarks finais em worker com máximos de 12,78 ms, 33,18 ms e 19,54 ms. `pnpm lint`, `pnpm typecheck`, `pnpm test` e `pnpm build` foram aprovados em 13/13 pacotes. A F8 não foi iniciada.

## F6 — Carteira e alertas — 4 de dezembro de 2026

- O pedido foi implementar somente a F6: carteira/alocação/P&L, treemap, TanStack Table + Virtual, RHF/Zod, alertas com `useActionState` + `useOptimistic`, push mock/real e e-mail com outbox, incluindo rollback verificável.
- A base F4 foi reutilizada: tabelas, ownership, cursores e tRPC já existiam. A implementação completou CRUD, métricas, UI protegida, evaluator e entrega sem criar uma API paralela.
- A instalação inicial de `firebase-admin` revelou dois riscos: scripts transitivos bloqueados pelo pnpm e resolução distinta do peer opcional de Drizzle. Como o prompt aceita push mock, o SDK sem uso foi removido. `@opentelemetry/api` foi mantido explicitamente em `@pulse/db` porque já existe no grafo Better Auth e unifica a identidade física dos tipos Drizzle.
- TanStack Table instalada era 9.3.1, cuja API principal mudou. A tabela usa a camada oficial `legacy` exportada pela própria v9, junto de `helper.columns()` para preservar tipos de accessors; isso evita inventar APIs e mantém Table + Virtual funcionais.
- O primeiro typecheck da UI expôs corretamente a diferença entre input/output de schemas Zod com `coerce`/`default`. Formulários passaram a usar schemas locais de input obrigatório e `valueAsNumber`, mantendo os contratos de servidor compartilhados.
- A primeira integração de alertas encontrou uma conexão fechada: duas funções retornavam o query builder sem `await` e o `finally` encerrava o pool. O `await` explícito corrigiu a execução antes do fechamento.
- O evaluator guarda `previousPrice` e só dispara ao mudar para o lado configurado do threshold. Evento e outbox são criados na mesma transação; o tick é escopado ao titular autenticado.
- Carteiras/posições usam snapshots do TanStack Query em `onMutate` e restauração em `onError`. Alertas usam reducer puro com `useOptimistic`; a resposta do `useActionState` substitui a projeção, produzindo rollback em erro.
- O primeiro smoke de navegador chegou até a edição de alerta e revelou dois rótulos “Ativo” no mesmo card. O campo de símbolo foi renomeado para “Símbolo”, melhorando a acessibilidade. O smoke foi isolado em conta temporária removida por cascade no `finally` e a segunda execução passou integralmente.
- Push mock exige opt-in de Notification e registra `/sw.js`; e-mail usa o mesmo transporte SMTP do reset de senha e chega ao Mailpit. O despachante persiste status, tentativas, erro e horário de entrega.
- Resultado da fase: `pnpm lint`, `pnpm typecheck`, `pnpm test` e `pnpm build` passaram em 12/12 pacotes; web terminou com 20 arquivos/31 testes; tRPC com 3 testes; o smoke Chrome comprovou CRUD de carteira/posição, edição/disparo de alerta e duas entregas da outbox.

## F5 — Detalhe da moeda — 4 de dezembro de 2026

- A rota direta foi mantida pública para que ISR seja efetivo; autenticação ficou apenas no contexto de origem do dashboard. O conteúdo é compartilhado entre `/coins/[symbol]` e o slot `dashboard/@modal/(..)coins/[symbol]`, evitando duas implementações visuais.
- Next 16.5 aplicou strict route matching e rejeitou um catch-all inalcançável dentro do slot aninhado. O arquivo foi removido em vez de habilitar `deprecated.looseRouteMatching`; `default.tsx`, `router.back()` e Escape cobrem o fluxo necessário.
- Lightweight Charts `5.3.0` e Jotai `3.1.0` foram confirmados no registry e nas documentações/tipos oficiais. A implementação usa a API v5 `chart.addSeries(Definition, options, paneIndex)`, não os antigos métodos `addCandlestickSeries`.
- O gráfico usa panes para volume e RSI, cleanup explícito e uma tabela HTML com os mesmos 180 candles. Indicadores puros (SMA, RSI e Bollinger) e fixtures históricas determinísticas receberam testes próprios.
- A primeira auditoria Lighthouse marcou o link de atribuição injetado no canvas como foco escondido por `aria-hidden`. O logo interno foi desativado e o link de atribuição visível foi preservado; a segunda medição passou com performance 100, acessibilidade 100, LCP 0,9 s e CLS 0.
- O smoke Playwright autenticou pelo endpoint oficial Better Auth, comprovou URL direta, modal interceptado, histórico/fechamento e cache ISR. Os quatro gates integrais passaram em 12/12 pacotes; a suíte web terminou com 17 arquivos/28 testes.
- Limitação deliberada: OHLCV continua sintético/mock-first nesta fase. Um provider real futuro deve preservar a série determinística como fallback e não pode apresentar o histórico como cotação em tempo real.

## Correção arquitetural da F4 — 4 de dezembro de 2026

- O primeiro avanço da F4 implementou uma API REST completa para mercado, watchlist, carteiras, alertas, cenários e administração. Essa base tinha validação, ownership, RBAC, paginação e testes úteis, mas contrariava a divisão explícita do prompt original.
- A correção criou `@pulse/api-trpc` para acesso interno autenticado, `@pulse/gql-api` com Yoga + Prisma para mercado/galeria pública e `@pulse/api-gql-client` com Codegen. REST foi reduzido a health; os endpoints `/api/v1/*` foram removidos depois de confirmar que não tinham consumidores.
- As camadas Drizzle, migrations `0005`–`0009`, validadores e integrações PostgreSQL foram reutilizados, evitando reescrever regras de ownership.
- Prisma 8 foi descartado por ainda estar em `8.0.0-rc.40`; a implementação fixa Prisma/Client/adapter-pg `7.10.1`. GraphQL `17.1.0`, Yoga `6.1.1` e tRPC `11.36.3` foram confirmados contra documentação/tipos atuais.
- O contrato de mercado usa uma projeção compartilhada com `null` explícito para campos nullable, eliminando a diferença entre JSON GraphQL e objetos tRPC. Um teste cruzado compara os dois protocolos e queries abusivas são rejeitadas por profundidade/complexidade.
- A tela `/api-comparison` usa o mesmo documento gerado em urql e Apollo Client; MSW 3 cobre REST, tRPC e GraphQL.
- Fechamento integral: `pnpm lint`, `pnpm typecheck`, `pnpm test` e `pnpm build` passaram em 12/12 pacotes. O web registrou 15 arquivos/23 testes, tRPC 3 testes e GraphQL 2 arquivos/4 testes; o teste de contrato comparou os protocolos e os testes de abuso confirmaram os limites de profundidade/complexidade.
- `docker compose build gql-api` concluiu; o contêiner iniciou em `localhost:4000`. Smokes retornaram HTTP 200 no health Yoga, 500 símbolos GraphQL começando por BTC, health web `status=ok` e 500 itens no `market.list` tRPC começando por BTC.
- O primeiro smoke web tentou um caminho `.next/standalone` inexistente. A configuração não usa `output: 'standalone'`; o smoke correto foi repetido com `next start` e passou. Não houve alteração de configuração para mascarar o erro operacional do comando.
- A imagem GraphQL mede aproximadamente 1,64 GB porque o runner copia o `node_modules` integral. A otimização com prune/deploy fica registrada como melhoria de produção, sem bloquear a arquitetura ou os gates funcionais da F4.

## F0 — Fundação

### Pedido

Criar a base verificável do monorepo Pulse em modo mock-first, sem iniciar F1.

### Acertos de primeira

- Diretório de destino vazio identificado antes de criar arquivos.
- Node v26.14.0 LTS, Git e Docker Compose confirmados no ambiente.
- PowerShell bloqueou `pnpm.ps1`; o procedimento documentado usa `pnpm.cmd` como alternativa sem mudar a política do sistema.

### Correções e aprendizados

- A consulta coletiva ao registry do pnpm interrompeu após alguns pacotes; versões serão validadas definitivamente por `pnpm install` e pelo lockfile gerado.

### Resultado

- `pnpm lint`: passou.
- `pnpm typecheck`: passou.
- `pnpm test`: passou (2 arquivos, 3 testes).
- `pnpm build`: passou.
- `docker compose up -d`: bloqueado pelo daemon Docker Desktop indisponível (`dockerDesktopLinuxEngine` não encontrado); não foi possível validar Postgres e Redis.
- Commit convencional: bloqueado porque o Git não possui identidade de autor configurada; nenhum commit foi criado.

### Correções aplicadas

- O Biome 2.6 mudou `rules.recommended` para `rules.preset`; a configuração foi migrada e formatada.
- Vitest 5.1.2 removeu a flag `--workspace` e a API `defineWorkspace`. A suíte usa agora uma configuração raiz com `defineConfig`, conferida contra os tipos instalados.
- A raiz passou a declarar `type: module`, removendo o aviso de configuração ESM do Vite/Vitest.

## F1 — Design system e CSS Lab

### Pedido

Construir tokens, componentes, Storybook e CSS Lab, sem iniciar dados/autenticação.

### Acertos de primeira

- Tokens semânticos usam OKLCH e o gerador de cor-base tem teste determinístico.
- O CSS Lab é um app Vite sem framework, mantendo as técnicas CSS observáveis diretamente.
- A auditoria axe foi incorporada ao teste do pacote UI.

### Correções e aprendizados

- Storybook 11 exige `.tsx` para arquivo de preview que contém JSX; `preview.ts` foi renomeado.
- Vitest 5 não aceita o antigo filtro `--project` na configuração usada; componentes usam configuração local jsdom.
- `vitest-axe` 0.1 não fornece o matcher Jest legado; o teste verifica diretamente `violations`.
- Artefatos `storybook-static` precisaram ser ignorados pelo Biome e Git para não lintar bundles minificados.

### Resultado

- `pnpm lint`, `pnpm typecheck`, `pnpm test` e `pnpm build`: passaram.
- Storybook e CSS Lab construíram com sucesso.
- Storybook mantém avisos não bloqueantes sobre TypeScript 7/docgen e minificação de diretivas Tailwind v4; ver `PROGRESS.md`.

## F2 — Dados e autenticação

### Pedido

Construir dados e autenticação local/mock com Drizzle, Better Auth, RBAC, i18n base e Next.

### Implementado antes do bloqueio

- Schema Drizzle e migration inicial para usuários, sessões, passkeys, contas, carteira, alertas, IA, flags e cache.
- Validação Zod compartilhada, RBAC puro e fluxo local mock de credenciais em Server Actions.
- App Next com rotas públicas/protegidas, proxy Edge-safe e pt-BR/en iniciais.

### Bloqueio e correções

- Docker Desktop continuou sem daemon, bloqueando banco e passkeys reais.
- O pnpm bloqueou builds nativos de Next/SWC; as aprovações foram declaradas, mas a sessão do terminal não concluiu a reinstalação verificável.
- O primeiro build revelou que proxy Edge não pode importar o adaptador que usa `node:crypto`; a constante do cookie foi isolada em módulo Edge-safe e `middleware` foi migrado para `proxy` do Next 16.

### Resultado

F2 não foi aceita e F3 não foi iniciada. Consulte `PROGRESS.md` para os comandos de retomada.

### Retomada em 4 de dezembro de 2026

- Docker Desktop foi iniciado; `pulse-postgres-1` e `pulse-redis-1` ficaram saudáveis.
- A migration Drizzle inicial foi aplicada ao Postgres local. O seed foi corrigido para carregar `../../.env` ao executar pelo pacote `@pulse/db`.
- Corrigidos: `pgcrypto` na migration para UUIDs, normalização de e-mail antes da validação Zod, resolução TypeScript do Next e imports relativos incompatíveis com Turbopack.
- `pnpm typecheck` e `pnpm test` passaram. O build isolado de `@pulse/web` compilou, concluiu o typecheck, coletou dados e gerou as páginas estáticas.
- A F2 continua não aceita: Better Auth real, OAuth e passkeys ainda não foram implementados nem validados. O postinstall de `@swc/core` também relatou uma limitação de permissões do cache nativo do Windows, embora o build do Next tenha funcionado.

### Continuação em 4 de dezembro de 2026

- Adicionados `better-auth` e `@better-auth/drizzle-adapter` ao `@pulse/web` para a próxima etapa de handlers e plugins.
- Implementado `realAuthAdapter` com Drizzle/Postgres para `MOCK_MODE=false`: bcrypt com custo 12, tabela `accounts` para credenciais, sessões persistidas de sete dias e logout que remove a sessão.
- Criado teste de integração contra Postgres para cadastro, hash de senha, sessão, login e revogação; passou e removeu os registros de teste ao final.
- `pnpm lint` e `pnpm typecheck` passaram após a implementação. A F2 permanece parcial: Better Auth ainda não está exposto por handlers HTTP e OAuth/passkeys exigem configuração adicional.

### Preparação Better Auth em 4 de dezembro de 2026

- Adicionada migration não destrutiva com colunas de sessão/conta compatíveis e tabela `verifications`; aplicada no Postgres local.
- Criados `better-auth.ts`, cliente React e rota `/api/auth/[...all]` usando adapter Drizzle, UUIDs, tabelas plurais, campo adicional `role` e `nextCookies()`.
- Adicionado `seed:admin` idempotente. Ele criou/promoveu `admin@pulse.local` como `ADMIN` e vinculou credencial bcrypt local.
- Lint e typecheck passam. A troca das Server Actions para o handler Better Auth será feita após validação HTTP de ponta a ponta para não regressar o fluxo persistido atual.
- O primeiro build com o handler exposto confirmou a proteção do Better Auth contra segredo padrão. Um segredo local aleatório de 64 caracteres foi configurado no `.env` ignorado pelo Git; o build voltou a compilar e concluir TypeScript.

### Continuação Better Auth em 4 de dezembro de 2026

- Corrigido o schema do adapter Drizzle: com `usePlural: true`, Better Auth exige as chaves `users`, `sessions`, `accounts` e `verifications`. `GET /api/auth/get-session` retornou `200` com `null`, confirmando o handler HTTP sem sessão.
- Google OAuth foi habilitado de forma condicional e a página de login recebeu o botão correspondente. As variáveis locais necessárias são sincronizadas para `apps/web/.env.local`, pois o app roda em `apps/web`.
- Criada a migration `0002_auth_audit` e auditoria mínima de cadastro, login bem-sucedido/falhou e logout. Senhas e tokens não são registrados.
- Validações após a alteração de schema: `pnpm --filter @pulse/db build`, `pnpm --filter @pulse/web typecheck`, `pnpm --filter @pulse/web test` e `pnpm lint` passaram. A validação interativa do Google e passkeys ainda requer navegador/conta/dispositivo.

### Migração integral para Better Auth em 4 de dezembro de 2026

- Server Actions de cadastro/login/logout, dashboard e admin foram migrados para a sessão Better Auth; o cookie próprio `pulse_session` e os adaptadores mock/real de credenciais foram removidos.
- Better Auth foi configurado para bcrypt com custo 12, preservando compatibilidade com a credencial administrativa já existente.
- Validado por HTTP: cadastro → cookie/sessão → dashboard → logout com `Origin` CSRF → dashboard redireciona para login.

### Reset, rate limiting e auditoria em 4 de dezembro de 2026

- Adicionado Mailpit ao Docker Compose: SMTP local em `localhost:1025` e caixa de entrada em `http://localhost:8025`.
- Implementado reset de senha Better Auth com token de uso único, tela de solicitação, tela de nova senha e revogação das sessões ao concluir a troca.
- Adicionado Redis como rate limiter para cadastro/login/reset; o fluxo fecha quando Redis está indisponível.
- Auditoria local passou a registrar eventos de cadastro, login bem-sucedido/falhou, logout e reset. Nenhum segredo, senha, token ou link é gravado.

### Passkeys WebAuthn em 4 de dezembro de 2026

- Instalado e configurado o plugin oficial `@better-auth/passkey` com `rpID=localhost`, `rpName=Pulse Local`, origem Better Auth local e verificação obrigatória do usuário.
- Migration `0003_better_auth_passkeys` aplicada para completar metadados WebAuthn obrigatórios na tabela `passkeys`.
- Adicionadas a tela protegida `/settings/security`, o cadastro/listagem/remoção de passkeys e o botão de entrada por passkey na página de login.
- Validado por HTTP que visitantes recebem `401` ao pedir opções de cadastro e que uma sessão autenticada recebe challenge WebAuthn com RP `localhost`; cadastro/uso/remoção físicos ainda dependem de Windows Hello ou outro autenticador real.

## F3 — Mercado ao vivo (continuação)

### Pedido

Completar as lacunas do F3 original antes da F4, mantendo o uso de REST/CoinGecko atual sem introduzir WebSocket de terceiro.

### Acertos de primeira

- `ws@8.23.1`, `zustand@5.1.0` e `tsx@4.23.15` foram consultados no registry antes de serem adicionados.
- O gateway usa replay fixo de fixtures, portanto inicia sem chaves de Binance/CoinGecko e o teste SSE não depende de rede externa.
- Redis pub/sub é usado quando disponível, com barramento local como degradação para não bloquear demonstração em modo mock.

### Correções e aprendizados

- O primeiro teste SSE leu o comentário inicial de conexão em vez do evento seguinte; ele passou a consumir o stream até encontrar `market.tick`.
- A variante Bun precisou ficar fora do typecheck Node, pois o runtime global Bun não existe nos tipos Node instalados. Ela continua executável por Bun; Node é o artefato compilado/testado padrão.
- Um smoke test que tentou reiniciar o servidor web já existente não teve permissão para encerrar o processo da porta 3000. O gateway foi validado isoladamente por `/health`, stream SSE e teste Vitest.

### Lista escalável, filtros URL e virtualização em 4 de dezembro de 2026

- Consultadas versões antes da instalação: `nuqs@2.10.3` e `@tanstack/react-virtual@3.14.32`.
- Expandida a fixture mock para 500 ativos determinísticos. Os seis ativos/inidicadores originais preservam sua ordem e séries explícitas; os 494 ativos adicionais são derivados somente da seed da fixture, sem aleatoriedade de runtime.
- Criado `VirtualMarketList`: busca, tipo e filtro de watchlist sincronizam com `q`, `kind` e `watched` na URL via `nuqs`; TanStack Virtual renderiza apenas o recorte visível.
- A primeira tentativa usou papéis ARIA de tabela sobre `div`; o Biome corretamente exigiu elementos semânticos/focáveis. O resultado final usa `<ul>/<li>` virtualizado, descrições acessíveis por linha e cabeçalho apenas visual, evitando tanto a violação de lint quanto o layout instável de `<table>` com linhas absolutas.
- Adicionados sparkline SVG com fallback textual, destaque de watchlist por `:has()` e fallback `[data-watched]`, e testes puros para a combinação determinística dos filtros.
- Resultado: fixtures 2/2, web lint, typecheck, testes web 14/14 e build web passaram.

### Testes de componente e medição reproduzível em 4 de dezembro de 2026

- Adicionados `msw@3.0.8`, `@testing-library/react@16.3.3` e `jsdom@31.0.1` explicitamente ao app web. A diretiva `@vitest-environment jsdom` evita transformar toda a suíte em teste DOM.
- O componente `MarketOverview` agora é exercitado contra respostas CoinGecko interceptadas por MSW, falha HTTP 429 com disclosure de fallback e um `EventSource` controlado que verifica conexão, tolerância a JSON inválido, atualização de preço válida e erro de conexão. A lista virtual é mockada nesse teste específico porque filtros/virtualização já têm teste de lógica próprio.
- Adicionado `autocannon@9.0.0` ao gateway e o script `benchmark`. Ele compara `/health` com 50 conexões durante 10 segundos, isola Redis usando `MARKET_TICK_BUS=local` e escreve o relatório em diretório ignorado pelo Git.
- A adaptação Windows exigiu invocar o arquivo JS do Autocannon diretamente com Node, em vez de executar `pnpm.cmd` por `spawn`; a abordagem anterior retornou `EINVAL`. O runner também inicia runtimes sem `shell`, eliminando o healthcheck inconsistente e o aviso de segurança de argumentos.
- Resultado executado em 4 de dezembro de 2026: Node v26.14.0 completou a carga sem erros/timeouts; a última execução registrou 41.090 req/s médios e latência p99 de 3 ms. Bun não estava instalado e foi corretamente marcado como `BUN_NOT_INSTALLED`, sem comparação artificial.
- Adicionado `@playwright/test@1.65.2` e `measure:market`. O script usa o Chrome local para coletar Event Timing e long tasks ao digitar no filtro do dashboard, mas exige `MARKET_MEASURE_URL` autenticada e falha se o campo não estiver presente. Não foi executado sem uma sessão válida, preservando a honestidade da métrica INP.

### Fechamento mensurado da F3 em 4 de dezembro de 2026

- `tsx` foi adicionado explicitamente ao `@pulse/web`, pois o script de medição não pode depender do binário transitivo/de outro workspace. A primeira execução então confirmou corretamente que Chrome headless não compartilha a sessão do navegador normal.
- O medidor foi evoluído para carregar o `.env` local, garantir o administrador com `seed:admin` e criar cookie no contexto Playwright através de `POST /api/auth/sign-in/email`, endpoint oficial Better Auth. Isso evita depender do perfil do navegador e evita repetir a Server Action protegida por rate limit.
- O pacote oficial `Oven-sh.Bun` 1.4.5 foi verificado e instalado por Winget. Como a sessão PowerShell antiga não recebeu o PATH atualizado, o benchmark aceita `BUN_EXECUTABLE_PATH`; o executável oficial foi localizado e usado explicitamente.
- Benchmark comparativo executado no mesmo host Windows, `GET /health`, 50 conexões, 10 segundos e `MARKET_TICK_BUS=local`: Node v26.14.0 teve 65.392 req/s médios, 0,22 ms médios e p99 de 2 ms; Bun 1.4.5 teve 62.674 req/s médios, 0,24 ms médios e p99 de 2 ms. Ambos tiveram zero erros/timeouts. O resultado vale somente para este endpoint/carga local.
- Medição autenticada do filtro concluída: Event Timing de entrada máximo de 40 ms, nenhuma long task e 58 ms para a lista refletir a busca única. O relatório separa explicitamente `worstInputInteractionMilliseconds` de `filterUpdateMilliseconds`; não trata a amostra sintética como INP de campo.
- F3 está concluída. F4 — Camada de API passa a ser a próxima fase autorizada.

## F4 — Camada de API

### Primeira fatia REST em 4 de dezembro de 2026

- Como o repositório não continha escopo detalhado próprio para F4, a primeira entrega foi limitada ao domínio já funcional e verificável: snapshot de mercado público e watchlist privada. Não foram inferidos endpoints de trading ou recomendações financeiras.
- Criado `/api/v1` para explicitar versionamento desde o início. Sucesso usa `data`/`meta.apiVersion`; erros usam código estável e mensagem, sem detalhes internos. O documento `docs/api/v1.md` registra cache, autenticação e idempotência.
- `GET /api/v1/market` reutiliza `getMarketSnapshot`, serializa datas para ISO e não expõe provider/configuração. `GET /api/v1/watchlist` e `PUT`/`DELETE /api/v1/watchlist/{symbol}` obtêm o titular pela sessão Better Auth, portanto não aceitam `userId` controlado pelo cliente.
- A primeira tentativa de typecheck do web falhou porque workspaces consomem o `dist` já publicado de `@pulse/validators`; depois de `pnpm --filter @pulse/validators build`, o tipo novo ficou disponível e typecheck/testes passaram. Isso confirma que alterações no contrato compartilhado exigem build antes de validar consumidores isolados.
- Foram adicionados cinco testes de handlers: serialização de `Date`, ausência de sessão, isolamento por usuário, normalização e mutações idempotentes, e rejeição de símbolo desconhecido. Resultado: validators 2 testes e web 11 arquivos/22 testes, lint, typecheck e build passaram.
- Smoke HTTP contra o servidor Next já ativo: mercado retornou `200` com `Cache-Control: public, max-age=30, stale-while-revalidate=30`; watchlist sem sessão retornou `401`.

### Carteiras e holdings em 4 de dezembro de 2026

- O schema inicial possuía tabelas `wallets`/`holdings`, mas não tinha unicidade suficiente para um upsert correto. A migration aditiva `0005_wallet_holdings_constraints` cria `wallets_user_name_unique` e `holdings_wallet_symbol_unique`; ela foi aplicada no Postgres local e os dois índices foram consultados diretamente.
- Foram adicionados validadores para ID de carteira UUID, criação de carteira e posição simulada (quantidade finita e positiva, custo médio finito e não negativo). Símbolos continuam restritos ao catálogo compartilhado do mercado.
- O domínio incorpora o titular (`userId`) nas predicates SQL de leitura, detalhe, upsert e remoção, em vez de depender apenas do handler. Isso evita que conhecer um UUID permita ler ou alterar uma carteira de outra conta.
- A API v1 agora expõe coleção/detalhe de carteiras e PUT/DELETE de holdings. Nome duplicado retorna `409`; corpo JSON inválido ou valores fora do contrato retornam `400`; carteira fora do escopo retorna `404` indistinguível de uma ausente. Não há corretora, custódia nem ordem real.
- Foram incluídos quatro cenários de handlers e um teste de integração PostgreSQL que cobre unicidade, upsert, remoção e isolamento. Após corrigir apenas a ordenação automática de imports exigida pelo Biome, validators passaram com 3 testes e web passou com 12 arquivos/27 testes, além de lint, typecheck e build.

### Alertas paginados em 4 de dezembro de 2026

- A coleção de alertas adotou cursor opaco composto por data de criação e UUID, em ordem decrescente, em vez de `offset`. Isso mantém páginas estáveis quando novos alertas são inseridos entre requisições. O limite padrão é 20 e o máximo é 100.
- A migration `0006_alerts_pagination` cria o índice `(user_id, created_at DESC, id DESC)`; ela foi aplicada e conferida diretamente em `pg_indexes` no Postgres local.
- Os contratos Zod aceitam somente condições `ABOVE`/`BELOW`, threshold finito/não negativo, símbolo normalizado, UUID de alerta e atualização booleana de `active`. Cursor adulterado, limite fora do intervalo ou JSON inválido retornam `400`.
- `GET`/`POST /api/v1/alerts` e `PATCH`/`DELETE /api/v1/alerts/{alertId}` derivam o titular da sessão. As mutations incorporam `userId` na predicate SQL, tornando um UUID de outra conta indistinguível de um recurso ausente (`404`).
- O primeiro typecheck encontrou a interação de `exactOptionalPropertyTypes` com `cursor: undefined`; os call sites passaram a omitir a propriedade opcional em vez de enviá-la explicitamente. Após a correção, web lint/typecheck, 13 arquivos/31 testes e build passaram.
- Esta fatia configura e administra regras. Avaliação contínua de preços, gravação em `alert_events` e entrega de notificações não foram simuladas como se já existissem.

### Cenários estruturados em 4 de dezembro de 2026

- O `jsonb` de cenários deixou de ser tratado como payload arbitrário pela API. O contrato exige capital inicial positivo, horizonte limitado e até 50 alocações com símbolos únicos e percentuais totalizando 100%; a existência dos símbolos é verificada contra o catálogo de mercado.
- A coleção reutiliza cursor opaco `createdAt + id`, limite 1–100 e ordem decrescente. A migration `0007_scenarios_api` adiciona nome único por titular e índice `(user_id, created_at DESC, id DESC)`; ambos foram aplicados e conferidos no PostgreSQL.
- `POST` cria e `PUT` substitui integralmente o documento. Conflitos de nome retornam `409`; UUID ausente/alheio retorna `404`; publicação por `USER` retorna `403 FORBIDDEN`, enquanto `PRO`/`ADMIN` passam pela regra central `hasRole`.
- A integração real cobre unicidade, duas páginas, cursor, leitura isolada, substituição e remoção. Os handlers cobrem paginação, detalhe, criação privada, bloqueio USER, publicação PRO, conflito e ownership. Resultado: validators 5 testes e web 14 arquivos/36 testes, lint, typecheck e build aprovados.
- `published` é somente estado persistido nesta etapa. Não foi inventado catálogo público nem cálculo de rentabilidade/projeção; esses recursos exigem contratos e fases próprias.

### Administração somente leitura em 4 de dezembro de 2026

- Foram expostas duas coleções globais exclusivamente para `ADMIN`: usuários e eventos mínimos de autenticação. A autorização ocorre antes da validação e da consulta, portanto `USER`/`PRO` não conseguem usar filtros ou cursores para inferir dados.
- A listagem de usuários usa seleção positiva de campos públicos e nunca consulta tabelas de contas, sessões, verificações ou passkeys. A auditoria também usa seleção positiva e omite `detail`, mesmo que registros legados contenham conteúdo livre.
- As duas coleções reutilizam cursor opaco `createdAt + id`, limite 1–100 e filtros Zod enumerados. A migration `0008_admin_api` adicionou índices globais e compostos por `role`/`event`; todos foram aplicados e confirmados no PostgreSQL local.
- A primeira integração falhou porque o banco local já continha outro evento legítimo `SIGN_IN_FAILURE`; o teste foi corrigido para provar a semântica global do filtro sem pressupor banco vazio. A implementação não foi alterada para acomodar a fixture.
- Mutações administrativas foram deliberadamente adiadas: troca de papel, suspensão e revogação precisam de reautenticação, proteção do último administrador e eventos de auditoria próprios.

### Paginação de watchlist e carteiras em 4 de dezembro de 2026

- As duas coleções privadas restantes passaram a aceitar `limit` 1–100 e cursor opaco `createdAt + id`. Diferentemente de alertas, cenários e administração, a ordem é ascendente para preservar a promessa v1 de ordem de criação, sem inverter resultados de clientes existentes.
- A watchlist manteve `data.symbols` e carteiras mantiveram `data.wallets`; somente `meta.nextCursor` foi acrescentado. A função interna que alimenta o dashboard continua retornando a watchlist completa, separada da consulta limitada da API.
- A migration `0009_owned_collections_pagination` removeu o índice antigo sem desempate e criou `(user_id, created_at, id)` nas duas tabelas. A aplicação foi registrada como migration 10 e os dois índices foram confirmados diretamente em `pg_indexes`.
- Testes HTTP cobrem cursor válido/inválido e escopo da sessão. As integrações PostgreSQL controlam timestamps para provar duas páginas estáveis e isolamento entre usuários.
