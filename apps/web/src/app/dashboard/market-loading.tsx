/** @arquivo apps/web/src/app/dashboard/market-loading.tsx @resumo Exibe placeholder semântico enquanto o snapshot de mercado é resolvido. @porque Suspense preserva a navegação e evita área vazia durante providers lentos. @modulo M7 Mercado e dashboard */
export function MarketLoading() {
  return (
    <section
      aria-busy="true"
      aria-labelledby="market-loading-title"
      className="market-overview market-loading"
    >
      <div>
        <p className="eyebrow">F3 / Visão de mercado</p>
        <h2 id="market-loading-title">Carregando mercado…</h2>
      </div>
      <div className="market-featured">
        <div className="market-skeleton" />
        <div className="market-skeleton" />
        <div className="market-skeleton" />
      </div>
      <div className="market-skeleton market-skeleton-table" />
    </section>
  );
}
