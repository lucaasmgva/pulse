/**
 * @arquivo  packages/ui/.storybook/preview.ts
 * @resumo   Aplica tokens e cenário de tema aos stories.
 * @porque   A revisão do catálogo precisa representar os temas que os apps consumidores receberão.
 * @modulo   M3 CSS moderno
 */
import type { Preview } from '@storybook/react-vite';
import '../src/styles.css';

const preview: Preview = {
  decorators: [
    (Story) => (
      <div
        data-pulse-theme="dark"
        style={{ background: 'var(--pulse-surface)', minHeight: '100vh', padding: '2rem' }}
      >
        <Story />
      </div>
    ),
  ],
};
export default preview;
