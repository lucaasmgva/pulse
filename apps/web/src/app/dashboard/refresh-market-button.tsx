/** @arquivo apps/web/src/app/dashboard/refresh-market-button.tsx @resumo Requisita uma nova renderização do snapshot atual do provider. @porque A ação permite atualizar dados sem depender de polling ou estado duplicado no cliente. @modulo M7 Mercado e dashboard */
'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { refreshMarketAction } from './market-actions';

export function RefreshMarketButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string>();
  function refreshMarket() {
    setMessage(undefined);
    startTransition(async () => {
      const result = await refreshMarketAction();
      router.refresh();
      setMessage(
        result.source === 'public-api'
          ? 'Consulta à CoinGecko atualizada agora.'
          : 'Dados públicos indisponíveis; snapshot sintético atualizado.',
      );
    });
  }
  return (
    <div className="market-refresh">
      <button disabled={pending} onClick={refreshMarket} type="button">
        {pending ? 'Consultando agora…' : 'Atualizar agora'}
      </button>
      {message ? <span aria-live="polite">{message}</span> : null}
    </div>
  );
}
