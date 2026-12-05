/**
 * @arquivo  apps/web/src/app/dashboard/layout.tsx
 * @resumo   Hospeda o dashboard e o slot paralelo usado pelo detalhe modal.
 * @porque   Parallel routes preservam filtros/scroll do dashboard enquanto a URL continua compartilhável.
 * @modulo   M2 React 19
 */
import type { ReactNode } from 'react';

export default function DashboardLayout({
  children,
  modal,
}: {
  readonly children: ReactNode;
  readonly modal: ReactNode;
}) {
  return (
    <>
      {children}
      {modal}
    </>
  );
}
