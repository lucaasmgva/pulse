/** @arquivo apps/gql-api/src/yoga.ts @resumo Monta Yoga com limites explícitos de abuso. @modulo M8 Camada de API */
import { useValidationRule } from '@envelop/core';
import { useDepthLimit } from '@graphile/depth-limit';
import { createComplexityRule, simpleEstimator } from 'graphql-query-complexity';
import { createYoga } from 'graphql-yoga';
import type { GraphqlContext } from './schema.js';
import { schema } from './schema.js';

export const GRAPHQL_MAX_DEPTH = 6;
export const GRAPHQL_MAX_COMPLEXITY = 200;

export function createPulseYoga(context: GraphqlContext) {
  return createYoga({
    schema,
    context,
    graphqlEndpoint: '/graphql',
    healthCheckEndpoint: '/health',
    maxRequestBodySize: 100_000,
    batching: { limit: 5 },
    plugins: [
      useDepthLimit({
        maxDepth: GRAPHQL_MAX_DEPTH,
        maxListDepth: 3,
        maxIntrospectionDepth: GRAPHQL_MAX_DEPTH,
        revealDetails: true,
      }),
      useValidationRule(
        createComplexityRule({
          maximumComplexity: GRAPHQL_MAX_COMPLEXITY,
          maxQueryNodes: 500,
          estimators: [simpleEstimator({ defaultComplexity: 1 })],
        }),
      ),
    ],
  });
}
