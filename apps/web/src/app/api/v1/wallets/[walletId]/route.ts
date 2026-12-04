/**
 * @arquivo  apps/web/src/app/api/v1/wallets/[walletId]/route.ts
 * @resumo   Retorna uma carteira e suas posições somente para o titular da sessão.
 * @porque   A mesma resposta 404 reduz enumeração de IDs e vazamento entre contas.
 * @modulo   M8 Camada de API
 */
import { walletIdSchema } from '@pulse/validators';
import { apiError, apiJson } from '../../../../../lib/api/http';
import { isApiErrorResponse, requireApiSession } from '../../../../../lib/api/session';
import { getWallet } from '../../../../../lib/portfolio/wallets';

export const dynamic = 'force-dynamic';

interface RouteContext {
  readonly params: Promise<{ readonly walletId: string }>;
}

export async function GET(_: Request, context: RouteContext) {
  const session = await requireApiSession();
  if (isApiErrorResponse(session)) return session;
  const parsed = walletIdSchema.safeParse((await context.params).walletId);
  if (!parsed.success) return apiError(404, 'NOT_FOUND', 'Carteira não encontrada.');
  const wallet = await getWallet(session.user.id, parsed.data);
  if (!wallet) return apiError(404, 'NOT_FOUND', 'Carteira não encontrada.');
  return apiJson(
    {
      data: { wallet: { ...wallet, createdAt: wallet.createdAt.toISOString() } },
      meta: { apiVersion: 'v1' },
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
