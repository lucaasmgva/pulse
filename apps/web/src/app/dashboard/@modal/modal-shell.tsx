/**
 * @arquivo  apps/web/src/app/dashboard/@modal/modal-shell.tsx
 * @resumo   Fornece semântica, foco e fechamento ao modal interceptado.
 * @porque   O slot controla a rota; router.back preserva histórico e reabre corretamente ao avançar.
 * @modulo   M2 React 19
 */
'use client';

import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { useEffect, useRef } from 'react';

export function ModalShell({ children }: { readonly children: ReactNode }) {
  const router = useRouter();
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeButton.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') router.back();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [router]);
  return (
    <div className="coin-modal-backdrop">
      <button
        aria-label="Fechar detalhe da moeda"
        className="coin-modal-dismiss"
        onClick={() => router.back()}
        type="button"
      />
      <section aria-label="Detalhe da moeda" aria-modal="true" className="coin-modal" role="dialog">
        <button
          className="coin-modal-close"
          onClick={() => router.back()}
          ref={closeButton}
          type="button"
        >
          Fechar
        </button>
        {children}
      </section>
    </div>
  );
}
