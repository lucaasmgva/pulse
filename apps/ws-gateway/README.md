# @pulse/ws-gateway

Gateway Node mock-first para ticks de mercado. Publica o replay determinístico de `@pulse/fixtures` no Redis e o entrega simultaneamente por SSE (`/events`) e WebSocket (`/ws`).

## Rodar

```powershell
pnpm --filter @pulse/ws-gateway dev
```

Use `http://localhost:3001/health` para diagnóstico, `http://localhost:3001/events` para SSE e `ws://localhost:3001/ws` para WebSocket.

## O que estudar

- SSE como transporte unidirecional leve para o dashboard.
- WebSocket como alternativa bidirecional para as fases de Watch Party.
- Redis pub/sub separando o produtor de ticks dos consumidores.
- `src/server.bun.ts` documenta a alternativa Bun; Node é o runtime padrão porque também é o runtime de deploy já usado pelo restante do monorepo.

## Benchmark Node vs. Bun

```powershell
pnpm --filter @pulse/ws-gateway benchmark
```

O script primeiro compila o gateway e então mede `GET /health` por 10 segundos, com 50 conexões, via `autocannon@9.0.0`. Cada runtime é iniciado em uma porta dedicada com `MARKET_TICK_BUS=local`, portanto Redis não afeta a comparação. O JSON completo é gravado em `benchmarks/results/` (ignorado pelo Git) e contém requisições, latência, erros e timeouts.

O script executa Node sempre e só executa Bun quando `bun --version` está disponível. Caso contrário, registra `BUN_NOT_INSTALLED` como `skipped`; não interpreta ausência de runtime como vitória do Node.
