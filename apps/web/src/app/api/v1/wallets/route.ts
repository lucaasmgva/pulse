/**
 * @arquivo  apps/web/src/app/api/v1/wallets/route.ts
 * @resumo   Lista e cria carteiras pertencentes ao usuário autenticado.
 * @porque   O cliente controla descrição/moeda, mas nunca a identidade proprietária.
 * @modulo   M8 Camada de API
 */
import { createWalletSchema, walletListQuerySchema } from '@pulse/validators';
import { apiError, apiJson } from '../../../../lib/api/http';
import { isApiErrorResponse as isInvalidRequest, readJson } from '../../../../lib/api/request';
import { isApiErrorResponse, requireApiSession } from '../../../../lib/api/session';
import { createWallet, decodeWalletCursor, listWallets } from '../../../../lib/portfolio/wallets';

export const dynamic = 'force-dynamic';

function walletJson(wallet: {
  readonly id: string;
  readonly name: string;
  readonly baseCurrency: string;
  readonly createdAt: Date;
}) {
  return { ...wallet, createdAt: wallet.createdAt.toISOString() };
}

export async function GET(request: Request) {
  const session = await requireApiSession();
  if (isApiErrorResponse(session)) return session;
  const url = new URL(request.url);
  const parsed = walletListQuerySchema.safeParse({
    limit: url.searchParams.get('limit') ?? undefined,
    cursor: url.searchParams.get('cursor') ?? undefined,
  });
  if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Paginação de carteiras inválida.');
  const cursor = parsed.data.cursor ? decodeWalletCursor(parsed.data.cursor) : undefined;
  if (parsed.data.cursor && !cursor)
    return apiError(400, 'VALIDATION_ERROR', 'Cursor de carteiras inválido.');
  const page = await listWallets(session.user.id, {
    limit: parsed.data.limit,
    ...(cursor ? { cursor } : {}),
  });
  return apiJson(
    {
      data: { wallets: page.wallets.map(walletJson) },
      meta: { apiVersion: 'v1', nextCursor: page.nextCursor },
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}

export async function POST(request: Request) {
  const session = await requireApiSession();
  if (isApiErrorResponse(session)) return session;
  const body = await readJson(request);
  if (isInvalidRequest(body)) return body;
  const parsed = createWalletSchema.safeParse(body);
  if (!parsed.success) return apiError(400, 'VALIDATION_ERROR', 'Dados de carteira inválidos.');
  const wallet = await createWallet(session.user.id, parsed.data);
  if (!wallet) return apiError(409, 'CONFLICT', 'Já existe uma carteira com este nome.');
  return apiJson(
    { data: { wallet: walletJson(wallet) }, meta: { apiVersion: 'v1' } },
    { status: 201, headers: { 'Cache-Control': 'private, no-store' } },
  );
}
