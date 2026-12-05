/**
 * @arquivo  apps/web/src/app/dashboard/page.tsx
 * @resumo   Exibe a sessão autenticada em um RSC protegido.
 * @porque   Middleware é uma otimização de borda; a página ainda autoriza no servidor como defesa em profundidade.
 * @modulo   M6 Formulários e segurança
 */
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { hasRole } from '../../lib/auth/rbac';
import { getPulseSession } from '../../lib/auth/session';
import { signOutAction } from '../auth-actions';
import { MarketLoading } from './market-loading';
import { MarketPanel } from './market-panel';
import { RefreshMarketButton } from './refresh-market-button';

export default async function DashboardPage() {
  const session = await getPulseSession();
  if (!session) redirect('/sign-in?next=/dashboard');
  return (
    <main>
      <header className="shell">
        <div>
          <p>Pulse / Dashboard</p>
          <h1>Olá, {session.user.name}</h1>
        </div>
        <form action={signOutAction}>
          <button type="submit">Sair</button>
        </form>
      </header>
      <p>
        Perfil: <strong>{session.user.role}</strong>
      </p>
      <p>Não é recomendação financeira.</p>
      <RefreshMarketButton />
      <Suspense fallback={<MarketLoading />}>
        <MarketPanel userId={session.user.id} />
      </Suspense>
      <p>
        <a href="/settings/security">Gerenciar passkeys e segurança</a>
      </p>
      <p>
        <a href="/api-comparison">Comparar urql e Apollo Client</a>
      </p>
      <p>
        <a href="/portfolio">Abrir carteira</a> · <a href="/alerts">Gerenciar alertas</a>
      </p>
      {hasRole(session.user.role, 'ADMIN') ? (
        <p>
          <a href="/admin">Abrir administração</a>
        </p>
      ) : (
        <p>
          Crie uma conta com domínio <span className="mono">@admin.pulse.local</span> para testar a
          rota Admin.
        </p>
      )}
    </main>
  );
}
