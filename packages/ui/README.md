# @pulse/ui

Componentes React do design system Pulse. Usa Tailwind v4, Radix Slot e tokens semânticos em OKLCH.

## Como rodar

- `pnpm --filter @pulse/ui dev` abre a Storybook em `http://localhost:6006`.
- `pnpm --filter @pulse/ui test` executa a auditoria axe.

## Decisões e o que estudar

- `asChild` é composição semântica do Radix Slot, não um wrapper visual.
- `tabular-nums` evita deslocamento de preço durante atualização.
- **DIDÁTICO:** o pacote traz Tailwind e CSS de componente; em produto, uma biblioteca publicada poderia entregar CSS compilado.
