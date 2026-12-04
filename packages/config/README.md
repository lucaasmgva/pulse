# @pulse/config

Configuração tipada compartilhada. Na F0, demonstra o contrato **mock-first** com uma função pura e testada.

## Como rodar

Na raiz: `pnpm --filter @pulse/config test`.

## Decisões e o que estudar

- `MOCK_MODE` só habilita adaptadores reais quando vale literalmente `false`.
- O pacote usa TypeScript estrito e ESM com `NodeNext`.
