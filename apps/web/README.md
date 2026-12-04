# @pulse/web

Aplicação principal Next.js do Pulse. A F2 entrega autenticação local mock-first, cookies seguros, RBAC e a base pt-BR/en.

## Como rodar

`pnpm --filter @pulse/web dev`

Crie uma conta em `/sign-up`; e-mails terminados em `@pro.pulse.local` e `@admin.pulse.local` ativam os papéis Pro e Admin no mock.

## Decisões

- Server Actions validam `FormData` com Zod no servidor.
- A sessão é um token aleatório em cookie HttpOnly, Secure em produção e SameSite=Lax.
- **DIDÁTICO:** sessão mock em memória é apropriada só para desenvolvimento; reiniciar o servidor limpa contas/sessões.
