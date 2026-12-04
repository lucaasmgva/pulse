/**
 * @arquivo  vitest.workspace.ts
 * @resumo   Configura a descoberta das suítes Vitest dos pacotes do monorepo.
 * @porque   Uma configuração raiz compatível com Vitest 5 fornece o contrato de qualidade sem API de workspace removida.
 * @antes    Configurações de teste tendiam a ficar duplicadas por aplicação.
 * @agora    A descoberta por workspace mantém cada pacote dono da sua configuração.
 * @modulo   M1 Fundação
 */
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/*/src/**/*.test.ts', 'apps/*/src/**/*.test.ts'],
    environment: 'node',
  },
});
