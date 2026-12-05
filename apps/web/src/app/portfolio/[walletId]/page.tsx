/** @arquivo apps/web/src/app/portfolio/[walletId]/page.tsx @resumo Exibe métricas e posições de uma carteira. @modulo M9 Carteira e alertas */
import { publicMarketQuotesFixture } from '@pulse/fixtures';
import { notFound, redirect } from 'next/navigation';
import { getPulseSession } from '../../../lib/auth/session';
import { calculatePortfolioMetrics } from '../../../lib/portfolio/metrics';
import { getWallet } from '../../../lib/portfolio/wallets';
import { WalletClient } from './wallet-client';

export default async function WalletPage({
  params,
}: {
  readonly params: Promise<{ walletId: string }>;
}) {
  const session = await getPulseSession();
  const { walletId } = await params;
  if (!session) redirect(`/sign-in?next=/portfolio/${walletId}`);
  const wallet = await getWallet(session.user.id, walletId);
  if (!wallet) notFound();
  const prices = new Map(publicMarketQuotesFixture.map((quote) => [quote.symbol, quote.priceUsd]));
  const metrics = calculatePortfolioMetrics(
    wallet.holdings.map((holding) => ({ ...holding, priceUsd: prices.get(holding.symbol) ?? 0 })),
  );
  return (
    <WalletClient initialMetrics={metrics} market={publicMarketQuotesFixture} wallet={wallet} />
  );
}
