# Pulse — resumo permanente

Projeto Pulse: dashboard cripto educacional; NUNCA trading real; aviso “Não é recomendação financeira”.
Antes de qualquer tarefa, leia `AGENTS.md` e `PROGRESS.md`. Regras completas em `AGENTS.md`.

1. Funciona ou não existe; termine com `pnpm verify` verde.
2. Mock-first: sem chaves de API; adaptadores real/mock e fixtures determinísticas.
3. Não invente APIs: confira versão e tipos; experimental usa alternativa estável + ADR.
4. Escopo fechado: somente a sessão atual; bugs antigos vão para `PROGRESS.md`.
5. Zod em entradas de servidor; LLM/notícias não confiáveis; sem `eval`.
6. Comente o porquê com cabeçalho didático, `DIDÁTICO` e `ARMADILHA`.
7. TypeScript strict sem `any`; Windows/PowerShell; Conventional Commits.
8. Núcleo nunca corta; Laboratório só no fim; uma sessão por vez e pare ao concluir.
