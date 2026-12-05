/**
 * @arquivo  apps/web/src/app/coins/indicator-help.tsx
 * @resumo   Explica indicadores usando Popover API nativa e anchor positioning progressivo.
 * @porque   A ajuda fica disponível por teclado sem biblioteca de tooltip; navegadores antigos recebem posicionamento absoluto seguro.
 * @modulo   M3 CSS moderno
 */
'use client';

import { useRef } from 'react';

export function IndicatorHelp({
  id,
  label,
  children,
}: {
  readonly id: 'ma' | 'bollinger' | 'rsi';
  readonly label: string;
  readonly children: string;
}) {
  const popover = useRef<HTMLDivElement>(null);
  return (
    <span className={`indicator-help indicator-help-${id}`}>
      <button
        aria-label={`O que é ${label}?`}
        className="indicator-help-trigger"
        onClick={() => popover.current?.togglePopover()}
        type="button"
      >
        ?
      </button>
      <div
        className={`indicator-help-popover indicator-help-popover-${id}`}
        popover="auto"
        ref={popover}
        role="tooltip"
      >
        <strong>{label}</strong>
        <span className="indicator-help-copy">{children}</span>
      </div>
    </span>
  );
}
