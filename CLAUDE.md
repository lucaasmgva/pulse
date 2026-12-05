# Instruções permanentes — Pulse

Antes de agir, leia `AGENTS.md` e `PROGRESS.md`. `AGENTS.md` contém as regras completas de qualidade,
segurança, comentários, contratos, tiers e protocolo de sessão.

## Resumo operacional

- Dashboard cripto educacional; nunca trading real; exiba “Não é recomendação financeira”.
- Mock-first e sem chaves no primeiro boot; fixtures determinísticas em `@pulse/fixtures`.
- Uma sessão por conversa, escopo fechado, branch `fase/<id>`, Conventional Commit e parada ao fim.
- Não invente APIs: confirme versão/tipos; experimental exige fallback e ADR.
- TypeScript strict sem `any`; Zod em toda entrada de servidor; segredos apenas em `.env`.
- Todo arquivo relevante explica `@porque`; decisões grandes recebem ADR.
- Núcleo nunca é cortado; Laboratório fica para depois das fases principais.
- Gate obrigatório: `pnpm verify` (`lint`, `typecheck`, `test`, `build`).

## Estado e retomada

O código e o Git vencem qualquer resumo antigo. Consulte `PROGRESS.md` para a última sessão concluída,
próxima sessão, divergências contratuais e pendências honestas. Não refaça fases marcadas como concluídas.
