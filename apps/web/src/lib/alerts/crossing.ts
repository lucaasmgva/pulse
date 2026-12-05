/** @arquivo apps/web/src/lib/alerts/crossing.ts @resumo Decide cruzamentos de preço sem I/O. @modulo M9 Carteira e alertas */
import type { AlertCondition } from '@pulse/validators';

export function crossedThreshold(
  condition: AlertCondition,
  threshold: number,
  previousPrice: number | null,
  currentPrice: number,
): boolean {
  if (previousPrice === null) return false;
  return condition === 'ABOVE'
    ? previousPrice <= threshold && currentPrice > threshold
    : previousPrice >= threshold && currentPrice < threshold;
}
