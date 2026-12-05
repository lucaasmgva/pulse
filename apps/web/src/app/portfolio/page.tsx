/** @arquivo apps/web/src/app/portfolio/page.tsx @resumo Lista e cria carteiras protegidas. @modulo M9 Carteira e alertas */
import { redirect } from 'next/navigation';
import { getPulseSession } from '../../lib/auth/session';
import { listWallets } from '../../lib/portfolio/wallets';
import { PortfolioClient } from './portfolio-client';

export default async function PortfolioPage() {
  const session = await getPulseSession();
  if (!session) redirect('/sign-in?next=/portfolio');
  const page = await listWallets(session.user.id, { limit: 100 });
  return (
    <main>
      <header className="shell">
        <div>
          <p className="eyebrow">F6 / Carteira</p>
          <h1>Suas carteiras</h1>
        </div>
        <a href="/dashboard">Dashboard</a>
      </header>
      <PortfolioClient initialWallets={page.wallets} />
    </main>
  );
}
