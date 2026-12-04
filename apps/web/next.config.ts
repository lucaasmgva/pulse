/**
 * @arquivo  apps/web/next.config.ts
 * @resumo   Configura o app Next para consumir pacotes internos do monorepo.
 * @porque   Transpilar workspaces evita publicar pacotes só para desenvolver a aplicação principal.
 * @modulo   M2 React 19
 */
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: [
    '@pulse/config',
    '@pulse/db',
    '@pulse/design-tokens',
    '@pulse/fixtures',
    '@pulse/ui',
    '@pulse/validators',
  ],
};
export default nextConfig;
