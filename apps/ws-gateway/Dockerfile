# @arquivo apps/ws-gateway/Dockerfile
# @resumo Empacota o gateway Node de preços para o Compose local.
# @porque A imagem isola o runtime do feed e aproxima o exercício do deploy real sem exigir chaves externas.
# @modulo M3 Dados ao vivo
FROM node:22-alpine AS build
WORKDIR /app
COPY . .
RUN corepack enable && pnpm install --frozen-lockfile && pnpm --filter @pulse/fixtures build && pnpm --filter @pulse/ws-gateway build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/ws-gateway/dist ./apps/ws-gateway/dist
COPY --from=build /app/apps/ws-gateway/package.json ./apps/ws-gateway/package.json
COPY --from=build /app/packages/fixtures/dist ./packages/fixtures/dist
COPY --from=build /app/packages/fixtures/package.json ./packages/fixtures/package.json
CMD ["node", "apps/ws-gateway/dist/server.js"]