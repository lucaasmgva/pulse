# Convenções para agentes — Pulse

## Regra de fase

Execute somente a fase autorizada. Ao terminar: rode as verificações, atualize `PROGRESS.md` e `AI-LOG.md`, faça um commit Conventional Commit e pare para reportar.

## Qualidade

- TypeScript estrito: não use `any`; prefira `unknown` e narrowing.
- Todo arquivo de código relevante começa com o cabeçalho didático em português definido no prompt do projeto.
- Comentários explicam decisões, não sintaxe óbvia. Use `DIDÁTICO` e `ARMADILHA` quando aplicável.
- Não acrescente dependências sem validar versão/documentação e justificar em comentário ou ADR.
- Não crie TODOs, stubs vazios ou integrações que dependam de chave para o primeiro boot.

## Dados e segurança

- `MOCK_MODE=true` é o padrão. Adaptadores reais exigem opt-in explícito por ambiente.
- Segredos ficam somente em `.env`; nunca são comitados.
- Valide entradas de servidor com Zod quando APIs forem introduzidas.
- O produto é visualização e simulação, nunca trading real; preserve o aviso de não recomendação financeira nas interfaces.

## Comandos obrigatórios da F0

```powershell
pnpm install
pnpm lint
pnpm typecheck
pnpm test
pnpm build
docker compose up -d
docker compose ps
```

Em ambientes onde o PowerShell bloqueia `pnpm.ps1`, execute `pnpm.cmd`.
