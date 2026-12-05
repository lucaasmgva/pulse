# ADR 0002 — tRPC vs GraphQL vs REST

- **Status:** Aceito
- **Data:** 2026-12-04

## Contexto

O Pulse precisa demonstrar três estilos de API sem criar três fontes de verdade. A primeira execução da F4 expandiu REST para domínios internos, contrariando a divisão prescrita no plano original.

## Decisão

- **tRPC** atende chamadas internas autenticadas de carteira, alertas e administração; os tipos fluem do router para o cliente sem schema público separado.
- **GraphQL** atende mercado e galeria pública; Yoga fornece o servidor, Prisma lê cenários publicados e Codegen gera documentos tipados usados por urql e Apollo.
- **REST** fica reservado a integrações orientadas a HTTP, como health, webhooks e imagem OG. Os endpoints REST já construídos permanecem temporariamente como compatibilidade e referência de testes, mas não definem a arquitetura-alvo.

A fonte mock da lista de mercado é `@pulse/fixtures`, compartilhada por tRPC e GraphQL. Serviços de domínio são injetados no contexto tRPC para que o pacote não importe Next.js nem Drizzle.

## Alternativas consideradas

1. **Tudo REST:** simples, mas não cumpre o objetivo didático nem os contratos da F4.
2. **Tudo GraphQL:** boa flexibilidade pública, porém aumenta custo para mutações internas fortemente tipadas.
3. **Tudo tRPC:** excelente dentro do monorepo TypeScript, mas inadequado como contrato público independente.

## Trade-offs

- Há mais ferramentas, builds e testes de contrato.
- A mesma entidade precisa de projeções coerentes entre protocolos.
- Limites de profundidade e complexidade são obrigatórios para reduzir abuso GraphQL.

## Escolha pragmática em produção

Uma equipe pequena normalmente escolheria um único estilo de API. A divisão tripla é **DIDÁTICA** e existe para comparar ergonomia, contrato público e segurança operacional.
