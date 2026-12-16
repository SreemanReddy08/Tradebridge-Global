# Testing

All suites run against real PostgreSQL 17 and Redis (no mocks for data stores).

| Layer | Command | Where |
|---|---|---|
| Unit (security, validation, worker templates, API env) | `pnpm test` | `packages/*/src/*.test.ts`, `apps/*/src/**/*.test.ts` |
| API integration (HTTP through the full Nest app) | `pnpm --filter @tradebridge/api test` | `apps/api/test/*.int.test.ts` — uses `TEST_DATABASE_URL`, resets schema, migrates and seeds |
| End-to-end + accessibility (axe) | `pnpm test:e2e` (`E2E_START_SERVERS=1` to boot servers; `PW_CHANNEL=chrome` to use system Chrome) | `tests/e2e/specs` — desktop + mobile projects |
| Load | `k6 run tests/load/api-read.js` | p95 < 300 ms and < 1 % errors thresholds |

## What the suites cover
* **Auth:** register, duplicate email, login/logout, lockout, refresh rotation + reuse detection, CSRF rejection (missing token, bad origin), MFA setup/verify/replay, step-up reauth, rate limiting.
* **Tenancy & RBAC:** cross-tenant reads/writes return 404, permission denials return 403, role-rank escalation blocked, last-owner protection, invitation email mismatch/single use, audit chain intact.
* **Catalog:** published-only results, fuzzy matching ("cotten towl"), SQL-injection probe.
* **E2E:** landing sections and CSP header, search, Hindi switch, FAQ keyboard use, axe scans, seller/buyer onboarding, invitations via email, activity log, MFA QR, admin access denial for customers, suspension with reason and audited effect.

## Latest results (build environment, 2026-12-16)
* Unit: security 8/8, validation 6/6, worker 3/3, API env 3/3 — pass.
* API: 27/27 across 4 files (auth + tenancy 21, catalog 3, env config 3) against Postgres 17 and Redis.
* `pnpm audit --audit-level=high`: no known vulnerabilities (after overriding `effect` to ≥3.22.1 for GHSA-7589-6fvf-x4pw in the Prisma CLI).
* Secret pattern scan of tracked files: no findings. gitleaks, CodeQL and Trivy run in CI only (not installed in the sandbox).
* Playwright: 19 passed, 1 skipped (Hindi switch is desktop-only by design).
* axe: 0 violations on `/`, `/register`, `/login`, `/search`.

## GitHub Actions (first green run, 2026-12-16)
All CI jobs pass: typecheck + unit + integration, Playwright E2E, security scanning (pnpm audit, gitleaks, CodeQL, Trivy config), Terraform validate for dev/staging/prod, and Docker image builds for api, worker, web and admin.
Trivy has two documented exceptions: the internet-facing ALB (CloudFront-only ingress) and HTTPS/SMTP egress from tasks.

## Still not executed
* k6 at reference load. A short autocannon burst confirmed the rate limiter holds (429s, p99 11 ms) but is **not** a latency benchmark.
* Figma and Context7 were not connected in this session.
