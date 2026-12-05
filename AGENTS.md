# Regras permanentes para agentes — Pulse

Leia este arquivo e `PROGRESS.md` antes de qualquer tarefa. Pulse é um dashboard cripto
educacional de visualização e simulação: **nunca implemente trading real** e mantenha o aviso
“Não é recomendação financeira” nas interfaces financeiras.

## Regras de ouro

1. **Funciona ou não existe:** sem TODO/stub vazio; termine a sessão com `pnpm verify` verde.
2. **Mock-first:** o primeiro boot funciona sem chaves. `MOCK_MODE=true` é o padrão; serviços
   externos usam adaptadores `mock` determinísticos e `real` ativado por ambiente.
3. **Não invente APIs:** confirme versão estável com `pnpm view` e leia tipos/README instalados.
   Experimental só com documentação estável; caso contrário, fallback + ADR e comentário de versão.
4. **Escopo fechado:** altere apenas a sessão autorizada. Bug antigo não bloqueante vai para
   `PROGRESS.md`; não atualize major nem refatore fase concluída por iniciativa própria.
5. **Honestidade:** não declare concluído sem executar o aceite. Bloqueio ou risco entra em
   “Pendências honestas”. Em conflito, o código real vence e a divergência é documentada.
6. **Segurança:** Zod em toda entrada de servidor; saída de LLM/notícia é não confiável; sem `eval`;
   cookies HttpOnly/Secure/SameSite; segredos somente em `.env` ignorado.
7. **Dependências:** cada pacote novo exige justificativa em comentário/ADR. Stack didática obrigatória
   usa `// DIDÁTICO:` quando uma escolha mais simples seria pragmática em produção.
8. **Ambiente:** Windows + PowerShell, Node 24+, pnpm. Scripts devem ser multiplataforma; hook usa
   `pnpm exec lint-staged`.
9. **Contexto curto:** leia apenas arquivos necessários; arquivos acima de 300 linhas pedem divisão.
10. **Uma sessão por vez:** valide, documente, commit, integre na `main` somente verde e pare.

## Comentários e elegância

Arquivos relevantes começam com `@arquivo`, `@resumo`, `@porque`, `@antes`, `@agora` e `@modulo`.
Comente decisões, não sintaxe. Use `// DIDÁTICO:` e `// ARMADILHA:`. Tecnologia moderna recebe uma
explicação curta no ponto de uso; CSS explica o que a técnica substitui e inclui fallback/reduced motion.
Cada pacote/app tem README; decisões grandes viram ADR em `docs/adr`.

TypeScript é `strict`, sem `any`; use `unknown` + narrowing, funções pequenas/puras, nomes em inglês,
comentários em português, tipos ponta a ponta e erros discriminados. UI segue tokens OKLCH, dark-first,
estados loading/vazio/erro/offline, WCAG 2.2 AA, teclado, foco visível, semântica, tabela alternativa para
gráficos e `prefers-reduced-motion`.

## Contratos que não mudam sem autorização

- Estado: TanStack Query = servidor; urql = GraphQL; Zustand = preços/UI global; Jotai = átomos;
  Redux Toolkit = replay/legacy; Context = tema/idioma; nuqs = URL.
- APIs: tRPC = carteira/alertas/admin; GraphQL = mercado/galeria; REST = health/webhooks/OG.
- Portas: web 3000, GraphQL 4000, gateway 4001, widget 4100, site 4321, CSS Lab 5173,
  gallery 5174, Storybook 6006, Postgres 5432 e Redis 6379.
- Pacotes usam `@pulse/*`; preserve os contratos reais já publicados. Divergências da especificação
  ficam registradas em `PROGRESS.md`.
- O motor `@pulse/simulation` é TS puro, determinístico, UTC e executado em Worker. O contrato real da
  F7 vence qualquer assinatura posterior divergente.

## Tiers e ordem restante

- **Núcleo:** nunca cortar: F8, F11, F15, F17, F18 e F20.
- **Importante:** simplificação honesta permitida: F10, F16, F19 e F14.
- **Laboratório:** somente depois: F9, F12 e F13.
- Ordem atual: F8 → F10 → F11 → F15 → F16 → F17 → F18 → F19 → F14 → F20; laboratório depois.

## Protocolo de sessão

1. Leia `AGENTS.md`, `PROGRESS.md` e só os arquivos da sessão.
2. Confirme `git status` limpo e execute `pnpm verify`; se falhar, pare e reporte.
3. Confirme a sessão anterior concluída e crie/entre em `fase/<id>`.
4. Faça o eco de oito regras: mock-first, escopo, APIs, Zod, `@porque`, verify, tier e parada.
5. Implemente somente a sessão A ou B autorizada.
6. Rode aceite + `pnpm verify`, atualize `PROGRESS.md`/`AI-LOG.md`, commit Conventional Commit.
7. Integre na `main` somente se verde, sugira tag `<id>-ok` e faça autochecagem sim/não.
8. Relate em até 15 linhas no formato obrigatório e pare, sem iniciar a próxima sessão.

```text
SESSÃO: F08-A | STATUS: concluída | pnpm verify: passou
FEITO: ...
COMO RODAR: ...
NÃO FEITO / PENDENTE: ...
DECISÕES QUE O PRÓXIMO AGENTE PRECISA SABER: ...
PRÓXIMA SESSÃO: F08-B
```
