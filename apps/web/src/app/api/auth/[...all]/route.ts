/**
 * @arquivo  apps/web/src/app/api/auth/[...all]/route.ts
 * @resumo   Monta os endpoints HTTP oficiais do Better Auth no App Router.
 * @porque   OAuth, passkeys e sessão HTTP precisam de um handler único e padronizado.
 * @modulo   M6 Formulários e segurança
 */
import { toNextJsHandler } from 'better-auth/next-js';
import { auth } from '../../../../lib/auth/better-auth';

export const { GET, POST } = toNextJsHandler(auth);
