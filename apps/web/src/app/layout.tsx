/**
 * @arquivo  apps/web/src/app/layout.tsx
 * @resumo   Define o shell RSC do web e aplica o tema inicial Pulse.
 * @porque   Layout de servidor entrega estrutura estável sem JavaScript de hidratação para navegação básica.
 * @modulo   M2 React 19
 */
import './globals.css';
import type { Metadata } from 'next';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import type { ReactNode } from 'react';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: 'Pulse',
  description: 'Dashboard de criptomoedas para visualização e simulação.',
};
export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html data-pulse-theme="dark" lang="pt-BR">
      <body>
        <Providers>
          <NuqsAdapter>{children}</NuqsAdapter>
        </Providers>
      </body>
    </html>
  );
}
