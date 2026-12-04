/**
 * @arquivo  apps/web/vitest.config.ts
 * @resumo   Isola testes de lógica de autenticação do runtime HTTP do Next.
 * @porque   Funções puras de RBAC e sessão recebem feedback rápido sem servidor externo.
 * @modulo   M6 Formulários e segurança
 */
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

Object.assign(process.env, loadEnv('test', '../..', ''));

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    setupFiles: ['src/test.setup.ts'],
  },
});
