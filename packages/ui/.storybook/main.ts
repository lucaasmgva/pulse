/**
 * @arquivo  packages/ui/.storybook/main.ts
 * @resumo   Configura Storybook sobre Vite e habilita verificações acessíveis no catálogo.
 * @porque   Vite mantém o laboratório rápido e addon-a11y torna feedback de WCAG visível durante desenvolvimento.
 * @modulo   M10 Acessibilidade
 */
import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.@(ts|tsx)'],
  addons: ['@storybook/addon-a11y'],
  framework: '@storybook/react-vite',
  docs: { autodocs: false },
};
export default config;
