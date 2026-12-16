# CLAUDE.md — TradeBridge Global

Project instructions for Claude and other contributors. Keep this file current when decisions change.

## Ground rules
* Never hardcode credentials or commit secrets. Secrets live in `.env` (gitignored) locally and AWS Secrets Manager in the cloud.
* Never connect to production databases or deploy/apply infrastructure without explicit authorisation from the project owner.
* Never claim a feature works without running its tests. Report failures and skipped checks honestly.
* Run the relevant tests after each major feature (unit → API integration → Playwright).
* Verify current framework docs before using an API you are unsure of (installed package docs under `node_modules/<pkg>/` or Context7 when available).
* Keep `documentation/07-implementation-checklist.md` up to date.
* No fabricated testimonials, statistics, partner logos or tariff figures. Demo data is labelled `[Demo]` and badged.
* Do not hold customer funds or implement escrow. Payments go through licensed providers.

## Architecture decisions (summary; full ADRs in documentation/02-architecture.md)
1. **Monorepo:** pnpm workspaces + Turborepo. Shared code in `packages/*`; apps never import from each other.
2. **Modular monolith API** (NestJS, ESM) with a separate BullMQ worker. Split into services only when a module needs independent scaling.
3. **PostgreSQL is the source of truth**, including search (tsvector + pg_trgm) until scale demands OpenSearch.
4. **Cookie sessions, not browser-stored tokens.** Access JWT (15 min) + rotating opaque refresh token; server-side session row checked per request.
5. **Authorization in the API only.** Guards are deny-by-default; the web apps only hide UI. Org membership is resolved from the route's `:orgId` on every request.
6. **Web apps call the API through a same-origin `/api` rewrite**, so cookies stay first-party and CSP `connect-src 'self'` holds.
7. **Money as BIGINT minor units** with an ISO currency code. UUIDv7 ids.
8. **Audit log is append-only and hash-chained** (DB trigger + advisory lock).

## Coding standards
* TypeScript strict everywhere with `noUncheckedIndexedAccess` (see `packages/config/tsconfig.base.json`). No `any` without a comment explaining why.
* Validate every input with the shared Zod schemas in `@tradebridge/validation`; objects are `.strict()`.
* API responses use the envelope `{ data, meta? }` / `{ error: { code, message, details?, requestId } }`. Error codes are stable strings.
* Service methods take the authenticated context and the verified `orgId`; never trust ids from request bodies for scoping.
* Raw SQL only through `Prisma.sql` tagged templates.
* UI: use `packages/ui` primitives and semantic tokens; no hex colours in app code. All animation through GSAP `useGSAP` with a `scope`, transform/opacity only, honouring `prefers-reduced-motion`.
* Accessibility: labelled controls, keyboard support, visible focus, axe-clean pages. Add new pages to the axe E2E spec.
* i18n: user-facing strings go in `apps/web/src/lib/i18n/en.json` (Hindi in `hi.json`, falls back to English).
* Commits: conventional style (`feat:`, `fix:`, `docs:`…), small and meaningful.

## Security requirements
* Argon2id for passwords; lockout + rate limits on auth routes; TOTP MFA; step-up reauth (`@RequireReauth`) for sensitive staff actions.
* CSRF: double-submit token + Origin check on every unsafe method. New mutation routes get this automatically; only `@SkipCsrf` with a written reason.
* Nonce-based CSP via `src/proxy.ts`; do not add `unsafe-eval` or inline scripts.
* Server-only code goes under `@tradebridge/security/server` / `@tradebridge/database`, which throw if bundled for the browser.
* Never log secrets, tokens, passwords or full personal data; use `redact()`.
* Every privileged or security-relevant action writes an audit entry.
* Uploads (Phase 2): presigned S3 PUT into quarantine → malware scan → promote; never serve inline.

## Database rules
* Create migrations with `--create-only`, review SQL, and **remove any statement that drops the raw objects** from the init migration (search vector, GIN/trigram/partial indexes, CHECKs, audit trigger, RLS). See `documentation/database.md`.
* Apply with `prisma migrate deploy`. `prisma migrate dev` without `--create-only` is interactive and may hang in CI/agents.

## Commands
```bash
pnpm infra:up | pnpm infra:down
pnpm db:generate | db:deploy | db:seed
pnpm build | typecheck | test | test:e2e | audit:deps
pnpm --filter @tradebridge/api openapi     # regenerate documentation/api/openapi.json (after build)
```
Integration tests need `TEST_DATABASE_URL` (a `*_test` database; the suite resets its schema) and Redis.

## Environment notes (build sandbox)
* Docker Hub pulls may be rate-limited; a local `redis-server` can stand in for the Redis container.
* The Terraform registry is unreachable from the sandbox, so `terraform validate` runs in CI only.
