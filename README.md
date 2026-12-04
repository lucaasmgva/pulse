# Pulse

Dashboard maximalista de criptomoedas para **visualização e simulação**. **Não é recomendação financeira e nunca executa trading real.**

> Estado atual: F0 — fundação do monorepo. Apps de interface e integrações chegam nas fases seguintes.

## Início rápido

```powershell
Copy-Item .env.example .env
pnpm install
docker compose up -d
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

No PowerShell com política de scripts restritiva, use `pnpm.cmd` no lugar de `pnpm`.

## Estrutura atual

- `packages/config`: contrato tipado para selecionar adaptadores mock/reais.
- `packages/fixtures`: primeira fixture sintética determinística.
- `docs/adr`: decisões de arquitetura que não devem ficar implícitas.
- `infra`: reservado para imagens e configurações de deploy das próximas fases.

## Comandos

| Comando                | Objetivo                             |
| ---------------------- | ------------------------------------ |
| `pnpm lint`            | Biome e lint de cada pacote          |
| `pnpm typecheck`       | TypeScript estrito em todo workspace |
| `pnpm test`            | Vitest em todos os pacotes           |
| `pnpm build`           | Gera `dist/` dos pacotes             |
| `docker compose up -d` | Sobe Postgres e Redis locais         |

Leia `PROGRESS.md` antes de continuar uma fase e `AGENTS.md` antes de alterar código.
