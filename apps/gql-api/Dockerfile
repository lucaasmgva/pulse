FROM node:24-alpine AS builder
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.base.json ./
COPY apps/gql-api ./apps/gql-api
COPY packages/api-trpc ./packages/api-trpc
COPY packages/fixtures ./packages/fixtures
COPY packages/validators ./packages/validators
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @pulse/fixtures build && pnpm --filter @pulse/gql-api build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/gql-api ./apps/gql-api
COPY --from=builder /app/packages/api-trpc ./packages/api-trpc
COPY --from=builder /app/packages/fixtures ./packages/fixtures
COPY --from=builder /app/packages/validators ./packages/validators
CMD ["node", "apps/gql-api/dist/src/server.js"]