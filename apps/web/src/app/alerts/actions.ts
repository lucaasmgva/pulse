/** @arquivo apps/web/src/app/alerts/actions.ts @resumo Server Actions de alertas e tick mock. @modulo M9 Carteira e alertas */
'use server';

import { publicMarketQuotesFixture } from '@pulse/fixtures';
import { alertIdSchema, createAlertSchema, updateAlertSchema } from '@pulse/validators';
import { revalidatePath } from 'next/cache';
import {
  createAlert,
  dispatchNotificationOutbox,
  evaluateAlertTick,
  listAlertEvents,
  listAlerts,
  listNotificationOutbox,
  removeAlert,
  updateAlert,
} from '../../lib/alerts/alerts';
import { getPulseSession } from '../../lib/auth/session';

export interface AlertView {
  readonly id: string;
  readonly symbol: string;
  readonly condition: 'ABOVE' | 'BELOW';
  readonly threshold: number;
  readonly active: boolean;
  readonly previousPrice: number | null;
  readonly lastEvaluatedAt: Date | null;
  readonly createdAt: Date;
}

export interface AlertActionState {
  readonly alerts: readonly AlertView[];
  readonly events: readonly { id: string; alertId: string; price: number; triggeredAt: Date }[];
  readonly outbox: readonly {
    id: string;
    channel: string;
    status: string;
    payload: unknown;
    attempts: number;
    createdAt: Date;
    deliveredAt: Date | null;
  }[];
  readonly error?: string;
  readonly success?: string;
  readonly notification?: { readonly title: string; readonly body: string };
}

async function stateFor(
  userId: string,
  message?: Pick<AlertActionState, 'error' | 'success' | 'notification'>,
): Promise<AlertActionState> {
  const [page, events, outbox] = await Promise.all([
    listAlerts(userId, { limit: 100 }),
    listAlertEvents(userId),
    listNotificationOutbox(userId),
  ]);
  return { alerts: page.alerts, events, outbox, ...message };
}

function value(formData: FormData, key: string): string {
  const candidate = formData.get(key);
  return typeof candidate === 'string' ? candidate : '';
}

export async function mutateAlertAction(
  previous: AlertActionState,
  formData: FormData,
): Promise<AlertActionState> {
  const session = await getPulseSession();
  if (!session) return { ...previous, error: 'Sessão expirada.' };
  const intent = value(formData, 'intent');
  try {
    if (intent === 'tick') return runMockTickAction(previous);
    if (intent === 'dispatch') {
      const result = await dispatchNotificationOutbox(session.user.id);
      return stateFor(session.user.id, {
        success: `${result.delivered} entrega(s) concluída(s); ${result.failed} falha(s).`,
      });
    }
    if (intent === 'remove') {
      const id = alertIdSchema.parse(value(formData, 'alertId'));
      if (!(await removeAlert(session.user.id, id)))
        return stateFor(session.user.id, { error: 'Alerta não encontrado.' });
    } else if (intent === 'update') {
      const id = alertIdSchema.parse(value(formData, 'alertId'));
      const input = updateAlertSchema.parse({
        symbol: value(formData, 'symbol'),
        condition: value(formData, 'condition'),
        threshold: Number(value(formData, 'threshold')),
        active: value(formData, 'active') === 'true',
      });
      if (!(await updateAlert(session.user.id, id, input)))
        return stateFor(session.user.id, { error: 'Alerta não encontrado.' });
    } else {
      const input = createAlertSchema.parse({
        symbol: value(formData, 'symbol'),
        condition: value(formData, 'condition'),
        threshold: Number(value(formData, 'threshold')),
      });
      await createAlert(session.user.id, input);
    }
    revalidatePath('/alerts');
    return stateFor(session.user.id, { success: 'Alteração persistida.' });
  } catch {
    return stateFor(session.user.id, {
      error: 'Não foi possível persistir. A alteração otimista foi desfeita.',
    });
  }
}

async function runMockTickAction(previous: AlertActionState): Promise<AlertActionState> {
  const session = await getPulseSession();
  if (!session) return { ...previous, error: 'Sessão expirada.' };
  let triggered = 0;
  for (const alert of previous.alerts.filter((item) => item.active)) {
    const current =
      publicMarketQuotesFixture.find((quote) => quote.symbol === alert.symbol)?.priceUsd ??
      alert.threshold;
    const margin = Math.max(Math.abs(alert.threshold) * 0.01, 0.01);
    const before =
      alert.condition === 'ABOVE' ? alert.threshold - margin : alert.threshold + margin;
    const after =
      alert.condition === 'ABOVE'
        ? alert.threshold + margin
        : Math.max(0, alert.threshold - margin);
    await evaluateAlertTick(
      session.user.id,
      alert.symbol,
      alert.previousPrice ?? before,
      new Date(),
    );
    const result = await evaluateAlertTick(
      session.user.id,
      alert.symbol,
      after || current,
      new Date(),
    );
    triggered += result.triggered;
  }
  revalidatePath('/alerts');
  return stateFor(session.user.id, {
    success: `${triggered} alerta(s) disparado(s) pelo tick mock.`,
    ...(triggered > 0
      ? {
          notification: {
            title: 'Pulse · alerta de preço',
            body: `${triggered} limite(s) cruzado(s).`,
          },
        }
      : {}),
  });
}
