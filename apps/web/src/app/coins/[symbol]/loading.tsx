/** @arquivo apps/web/src/app/coins/[symbol]/loading.tsx @resumo Exibe skeleton durante navegação para o detalhe. @modulo M2 React 19 */
export default function CoinLoading() {
  return (
    <main
      aria-busy="true"
      aria-label="Carregando detalhe da moeda"
      className="coin-page coin-loading"
    >
      <div />
      <div />
      <div />
    </main>
  );
}
