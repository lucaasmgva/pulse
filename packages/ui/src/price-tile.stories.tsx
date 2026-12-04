/**
 * @arquivo  packages/ui/src/price-tile.stories.tsx
 * @resumo   Demonstra uma tile de preço com tipografia numérica estável.
 * @porque   Estados de alta/baixa devem ser revisados juntos para preservar contraste.
 * @modulo   M3 CSS moderno
 */
import type { Meta, StoryObj } from '@storybook/react-vite';
import { PriceTile } from './price-tile.js';

const meta = {
  component: PriceTile,
  title: 'Pulse/PriceTile',
  args: { symbol: 'BTC', price: '$64,320.40', change: 2.4 },
} satisfies Meta<typeof PriceTile>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Positive: Story = {};
export const Negative: Story = { args: { change: -4.18 } };
