/** @arquivo packages/api-gql-client/codegen.ts @resumo Gera TypedDocumentNode a partir do schema público local. @modulo M8 Camada de API */
import type { CodegenConfig } from '@graphql-codegen/cli';

const config: CodegenConfig = {
  schema: '../../apps/gql-api/src/schema.graphql',
  documents: ['src/**/*.graphql'],
  generates: {
    'src/generated/': {
      preset: 'client',
      presetConfig: { fragmentMasking: false },
      config: { useTypeImports: true, importExtension: '.js' },
    },
  },
  ignoreNoDocuments: false,
};

export default config;
