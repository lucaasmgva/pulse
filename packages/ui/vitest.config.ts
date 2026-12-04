/**
 * @arquivo  packages/ui/vitest.config.ts
 * @resumo   Executa testes de componentes em um DOM simulado e carrega matchers de acessibilidade.
 * @porque   Testes de domínio continuam no ambiente Node; somente componentes pagam o custo do jsdom.
 * @modulo   M10 Acessibilidade
 */
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.tsx'],
  },
});
