/** @arquivo apps/web/src/app/alerts/page.tsx @resumo Tela protegida de alertas e entregas. @modulo M9 Carteira e alertas */
import { redirect } from 'next/navigation';
import { listAlertEvents, listAlerts, listNotificationOutbox } from '../../lib/alerts/alerts';
import { getPulseSession } from '../../lib/auth/session';
import { AlertsClient } from './alerts-client';

export default async function AlertsPage() {
  const session = await getPulseSession();
  if (!session) redirect('/sign-in?next=/alerts');
  const [page, events, outbox] = await Promise.all([
    listAlerts(session.user.id, { limit: 100 }),
    listAlertEvents(session.user.id),
    listNotificationOutbox(session.user.id),
  ]);
  return (
    <main>
      <header className="shell">
        <div>
          <p className="eyebrow">F6 / Alertas</p>
          <h1>Alertas de preço</h1>
        </div>
        <a href="/dashboard">Dashboard</a>
      </header>
      <AlertsClient initialState={{ alerts: page.alerts, events, outbox }} />
    </main>
  );
}
