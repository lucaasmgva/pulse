/**
 * @arquivo  packages/ui/src/button.stories.tsx
 * @resumo   Documenta variantes do botão em um ambiente isolado do aplicativo.
 * @porque   Stories viram catálogo visual e alvo de auditoria a11y antes da integração em telas.
 * @modulo   M3 CSS moderno
 */
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from './button.js';

const meta = {
  component: Button,
  title: 'Pulse/Button',
  args: { children: 'Simular cenário' },
} satisfies Meta<typeof Button>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Primary: Story = {};
export const Secondary: Story = { args: { variant: 'secondary' } };
