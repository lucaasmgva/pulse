# @pulse/simulation

Motor TypeScript puro da Máquina do Tempo. Não usa React, rede ou relógio de runtime e não executa
trading real. Os resultados são simulações educacionais, não recomendação financeira.

## Como rodar

```powershell
pnpm --filter @pulse/simulation test:coverage
pnpm --filter @pulse/simulation benchmark
```

## Decisões

- O aporte inicial é expresso em BRL e convertido para USD pela cotação do primeiro dia.
- Ativo sem preço inicial mantém sua parcela em caixa USD até o primeiro preço disponível.
- O baseline mantém os dólares iniciais em caixa; sua oscilação em BRL vem apenas do USD/BRL.
- Rebalanceamentos ocorrem no primeiro dia disponível de cada novo mês/trimestre.
- A taxa percentual incide em cada compra/venda; nenhum spread ou imposto é inventado.

## O que estudar aqui

- Funções puras e determinísticas, datas civis UTC e forward-fill.
- Replay por eventos discriminados e ponte de Web Worker com `postMessage` tipado.
- Testes de propriedades financeiras, cobertura mínima e benchmark reproduzível.
