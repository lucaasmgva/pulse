/**
 * @arquivo  packages/ui/src/price-tile.tsx
 * @resumo   Exibe preço e variação com números tabulares e anúncio moderado para leitores de tela.
 * @porque   Atualizações financeiras não podem deslocar layout nem inundar tecnologias assistivas.
 * @modulo   M3 CSS moderno
 */
import { cn } from './lib/cn.js';

export interface PriceTileProps {
  readonly symbol: string;
  readonly price: string;
  readonly change: number;
}

export function PriceTile({ symbol, price, change }: PriceTileProps) {
  const isPositive = change >= 0;
  return (
    <section aria-label={`Preço de ${symbol}`} className="pulse-price-tile">
      <span className="pulse-label">{symbol}</span>
      <strong aria-live="polite" className="pulse-price">
        {price}
      </strong>
      <span className={cn('pulse-change', isPositive ? 'pulse-positive' : 'pulse-negative')}>
        {isPositive ? '+' : ''}
        {change.toFixed(2)}%
      </span>
    </section>
  );
}
