/** @arquivo apps/web/src/app/api-comparison/page.tsx @resumo Compara clientes GraphQL sobre um contrato gerado único. @modulo M8 Camada de API */
import { GraphqlComparison } from './graphql-comparison';

export default function ApiComparisonPage() {
  return (
    <main>
      <p className="eyebrow">F4 / Camada de API</p>
      <h1>urql vs Apollo Client</h1>
      <p>
        Ambos executam o mesmo <span className="mono">MarketDocument</span> gerado por GraphQL Code
        Generator. A diferença observada é do cliente e do cache, não do contrato.
      </p>
      <GraphqlComparison />
      <p>
        <a href="/dashboard">Voltar ao dashboard</a>
      </p>
    </main>
  );
}
