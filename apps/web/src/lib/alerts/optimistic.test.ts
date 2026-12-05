import { describe, expect, it } from 'vitest';
import type { AlertView } from '../../app/alerts/actions';
import { projectAlerts } from './optimistic';

const alert: AlertView = {
  id: 'alert-1',
  symbol: 'BTC',
  condition: 'ABOVE',
  threshold: 100,
  active: true,
  previousPrice: null,
  lastEvaluatedAt: null,
  createdAt: new Date('2026-12-05T12:00:00Z'),
};

describe('projectAlerts', () => {
  it('não altera o snapshot usado para rollback', () => {
    const snapshot = [alert] as const;
    const projected = projectAlerts(snapshot, {
      type: 'update',
      alert: { ...alert, threshold: 120 },
    });
    expect(projected[0]?.threshold).toBe(120);
    expect(snapshot[0].threshold).toBe(100);
    expect(projectAlerts(snapshot, { type: 'remove', id: alert.id })).toEqual([]);
  });
});
