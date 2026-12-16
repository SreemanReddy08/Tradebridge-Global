# syntax=docker/dockerfile:1.7
FROM node:25-alpine AS base
RUN corepack enable && apk add --no-cache libc6-compat
WORKDIR /repo

FROM base AS build
COPY . .
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile
RUN pnpm --filter @tradebridge/api... build && pnpm deploy --filter @tradebridge/api --prod --legacy /out

FROM node:25-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
# Non-root, read-only friendly image.
RUN addgroup -S app && adduser -S app -G app
COPY --from=build --chown=app:app /out ./
COPY --from=build --chown=app:app /repo/apps/api/dist ./dist
COPY --from=build --chown=app:app /repo/packages/database/prisma ./prisma
USER app
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=3s CMD wget -qO- http://127.0.0.1:4000/api/v1/health/live || exit 1
CMD ["node", "--enable-source-maps", "dist/main.js"]
