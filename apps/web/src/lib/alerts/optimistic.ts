/** @arquivo apps/web/src/lib/alerts/optimistic.ts @resumo Projeta CRUD de alertas antes da confirmação. @modulo M9 Carteira e alertas */
import type { AlertView } from '../../app/alerts/actions';

export type AlertOptimisticOperation =
  | { readonly type: 'remove'; readonly id: string }
  | { readonly type: 'update'; readonly alert: AlertView }
  | { readonly type: 'add'; readonly alert: AlertView };

export function projectAlerts(
  alerts: readonly AlertView[],
  operation: AlertOptimisticOperation,
): readonly AlertView[] {
  if (operation.type === 'remove') return alerts.filter((alert) => alert.id !== operation.id);
  if (operation.type === 'update')
    return alerts.map((alert) => (alert.id === operation.alert.id ? operation.alert : alert));
  return [operation.alert, ...alerts];
}
