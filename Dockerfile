FROM node:24-slim AS builder

RUN npm install -g pnpm@10
WORKDIR /src
COPY . .

RUN pnpm install --frozen-lockfile || pnpm install --no-frozen-lockfile
RUN BASE_PATH=/ pnpm --filter @workspace/novelai-gen run build && pnpm --filter @workspace/api-server run build

FROM node:24-slim

WORKDIR /src/artifacts/api-server
COPY --from=builder /src/artifacts/api-server/dist ./dist
COPY --from=builder /src/artifacts/api-server/package.json ./package.json
COPY --from=builder /src/artifacts/novelai-gen/dist/public /src/artifacts/novelai-gen/dist/public

ENV NODE_ENV=production
ENV PORT=8080

EXPOSE 8080
CMD ["node", "--enable-source-maps", "./dist/index.mjs"]
