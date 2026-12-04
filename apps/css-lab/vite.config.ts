/**
 * @arquivo  apps/css-lab/vite.config.ts
 * @resumo   Mantém o laboratório como app Vite de CSS/HTML sem framework.
 * @porque   CSS moderno fica mais fácil de estudar quando não é escondido por abstrações de componentes.
 * @modulo   M3 CSS moderno
 */
import { defineConfig } from 'vite';

export default defineConfig({
  build: { outDir: 'dist', sourcemap: true },
});
