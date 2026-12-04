/** @arquivo apps/web/src/app/dashboard/loading.tsx @resumo Mostra estado de carregamento na transição inteira para o dashboard. @porque Navegação de rota precisa de feedback mesmo antes da sessão e do provider terminarem. @modulo M7 Mercado e dashboard */
import { MarketLoading } from './market-loading';

export default function DashboardLoading() {
  return (
    <main>
      <MarketLoading />
    </main>
  );
}
