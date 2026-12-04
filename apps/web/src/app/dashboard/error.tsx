/** @arquivo apps/web/src/app/dashboard/error.tsx @resumo Apresenta fallback recuperável quando dados do dashboard falham. @porque Falhas de provider não devem derrubar logout, segurança ou navegação autenticada. @modulo M7 Mercado e dashboard */
'use client';

export default function DashboardError({
  reset,
}: {
  readonly error: Error;
  readonly reset: () => void;
}) {
  return (
    <main>
      <section aria-labelledby="dashboard-error-title" className="market-error">
        <p className="eyebrow">Dados de mercado indisponíveis</p>
        <h1 id="dashboard-error-title">Não foi possível atualizar o dashboard.</h1>
        <p>Suas configurações de conta permanecem seguras. Tente buscar o snapshot novamente.</p>
        <button onClick={reset} type="button">
          Tentar novamente
        </button>
      </section>
    </main>
  );
}
