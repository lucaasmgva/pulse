/**
 * @arquivo  apps/web/src/app/dashboard/@modal/(..)coins/[symbol]/page.tsx
 * @resumo   Intercepta a página pública de moeda quando a navegação nasce no dashboard.
 * @porque   O matcher conta segmentos, não a pasta @modal; coins é irmão de dashboard na raiz.
 * @modulo   M2 React 19
 */
import { CoinDetail } from '../../../../coins/coin-detail';
import { ModalShell } from '../../modal-shell';

export default async function CoinModalPage({
  params,
}: {
  readonly params: Promise<{ symbol: string }>;
}) {
  const { symbol } = await params;
  return (
    <ModalShell>
      <CoinDetail symbol={symbol} />
    </ModalShell>
  );
}
