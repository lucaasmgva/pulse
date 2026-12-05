/**
 * @arquivo  apps/web/src/proxy.ts
 * @resumo   Protege rotas de dashboard e administração antes da renderização no Next 16.
 * @porque   Proxy substitui a convenção middleware nesta versão e permanece Edge-safe.
 * @modulo   M6 Formulários e segurança
 */
import { type NextRequest, NextResponse } from 'next/server';

const betterAuthSessionCookie = 'better-auth.session_token';

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (
    (path.startsWith('/dashboard') ||
      path.startsWith('/admin') ||
      path.startsWith('/settings') ||
      path.startsWith('/portfolio') ||
      path.startsWith('/alerts')) &&
    !request.cookies.get(betterAuthSessionCookie)?.value
  ) {
    const login = new URL('/sign-in', request.url);
    login.searchParams.set('next', path);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}
export const config = {
  matcher: [
    '/dashboard/:path*',
    '/admin/:path*',
    '/settings/:path*',
    '/portfolio/:path*',
    '/alerts/:path*',
  ],
};
