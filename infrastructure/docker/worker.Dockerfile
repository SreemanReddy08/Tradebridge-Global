# syntax=docker/dockerfile:1.7
FROM node:25-alpine AS base
RUN corepack enable
WORKDIR /repo

FROM base AS build
COPY . .
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile
RUN pnpm --filter @tradebridge/worker build && pnpm deploy --filter @tradebridge/worker --prod --legacy /out

FROM node:25-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
RUN addgroup -S app && adduser -S app -G app
COPY --from=build --chown=app:app /out ./
COPY --from=build --chown=app:app /repo/apps/worker/dist ./dist
USER app
CMD ["node", "--enable-source-maps", "dist/main.js"]
