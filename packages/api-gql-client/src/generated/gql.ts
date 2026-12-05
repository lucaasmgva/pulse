/* eslint-disable */
import * as types from './graphql.js';
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';

/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 * Learn more about it here: https://the-guild.dev/graphql/codegen/plugins/presets/preset-client#reducing-bundle-size
 */
type Documents = {
    "query Market {\n  market {\n    symbol\n    name\n    kind\n    priceUsd\n    change24hPercent\n    marketCapUsd\n    volume24hUsd\n    sparkline\n  }\n}": typeof types.MarketDocument,
    "query PublicScenarios($limit: Int = 20) {\n  publicScenarios(limit: $limit) {\n    id\n    name\n    createdAt\n    author {\n      name\n    }\n    payload {\n      initialCapitalUsd\n      horizonDays\n      allocations {\n        symbol\n        allocationPercent\n      }\n    }\n  }\n}": typeof types.PublicScenariosDocument,
};
const documents: Documents = {
    "query Market {\n  market {\n    symbol\n    name\n    kind\n    priceUsd\n    change24hPercent\n    marketCapUsd\n    volume24hUsd\n    sparkline\n  }\n}": types.MarketDocument,
    "query PublicScenarios($limit: Int = 20) {\n  publicScenarios(limit: $limit) {\n    id\n    name\n    createdAt\n    author {\n      name\n    }\n    payload {\n      initialCapitalUsd\n      horizonDays\n      allocations {\n        symbol\n        allocationPercent\n      }\n    }\n  }\n}": types.PublicScenariosDocument,
};

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 *
 *
 * @example
 * ```ts
 * const query = graphql(`query GetUser($id: ID!) { user(id: $id) { name } }`);
 * ```
 *
 * The query argument is unknown!
 * Please regenerate the types.
 */
export function graphql(source: string): unknown;

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query Market {\n  market {\n    symbol\n    name\n    kind\n    priceUsd\n    change24hPercent\n    marketCapUsd\n    volume24hUsd\n    sparkline\n  }\n}"): (typeof documents)["query Market {\n  market {\n    symbol\n    name\n    kind\n    priceUsd\n    change24hPercent\n    marketCapUsd\n    volume24hUsd\n    sparkline\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query PublicScenarios($limit: Int = 20) {\n  publicScenarios(limit: $limit) {\n    id\n    name\n    createdAt\n    author {\n      name\n    }\n    payload {\n      initialCapitalUsd\n      horizonDays\n      allocations {\n        symbol\n        allocationPercent\n      }\n    }\n  }\n}"): (typeof documents)["query PublicScenarios($limit: Int = 20) {\n  publicScenarios(limit: $limit) {\n    id\n    name\n    createdAt\n    author {\n      name\n    }\n    payload {\n      initialCapitalUsd\n      horizonDays\n      allocations {\n        symbol\n        allocationPercent\n      }\n    }\n  }\n}"];

export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> = TDocumentNode extends DocumentNode<  infer TType,  any>  ? TType  : never;