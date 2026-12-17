# TradeBridge Global

**Connecting Indian Businesses to Global Opportunities.**

An international B2B trade marketplace where verified Indian manufacturers, exporters and wholesalers meet overseas buyers. This repository holds the web app, the admin console, the API, the background worker, shared packages, infrastructure as code and documentation.

> Status: **Phase 1 (foundation) is implemented and tested.** Marketplace workflows (verification uploads, catalog management, RFQs, quotations, orders, messaging, trade intelligence, billing) are designed but not built yet. See [documentation/07-implementation-checklist.md](documentation/07-implementation-checklist.md).

## What works today
* Registration with an organisation, login, account lockout, refresh-token rotation, TOTP MFA, step-up re-authentication
* Organisations, invitations by email, role management with RBAC and tenant isolation
* Tamper-evident audit log with chain verification
* Public catalog search (Postgres full-text + fuzzy) over clearly labelled demo listings
* Premium landing page with GSAP motion, dark/light mode, English and Hindi
* Customer dashboard (overview, team, activity, security) and staff admin console (organisations, suspension, audit)

## Stack
Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Radix · GSAP · TanStack Query/Table · NestJS 12 · PostgreSQL 17 · Prisma 7 · Redis · BullMQ · Playwright · Turborepo · Terraform (AWS reference). Details and versions: [documentation/02-architecture.md](documentation/02-architecture.md).

## Repository layout
```
apps/web        public site + customer dashboard (port 3000)
apps/admin      staff console (port 3001)
apps/api        NestJS REST API (port 4000, /api/v1, OpenAPI at /api/docs)
apps/worker     BullMQ jobs (email delivery)
packages/ui, database, types, validation, config, security
infrastructure/docker, infrastructure/terraform
tests/e2e (Playwright), tests/load (k6)
documentation/
```

## Local setup
Requirements: Node ≥ 22.12, pnpm 10, Docker (Docker Desktop on Windows/macOS, running). Works on Windows (PowerShell), macOS and Linux.

```bash
pnpm install
cp .env.example .env                       # then fill JWT_ACCESS_SECRET, MFA_ENCRYPTION_KEY (see comments)
cp .env packages/database/.env
pnpm infra:up                              # Postgres 17, Redis 7, Mailpit
pnpm db:deploy && pnpm db:seed             # seed builds the packages it needs
pnpm dev                                   # builds shared packages, then runs api, worker, web, admin
```

| URL | What |
|---|---|
| http://localhost:3000 | Website and dashboard |
| http://localhost:3001 | Admin console |
| http://localhost:4000/api/docs | OpenAPI (non-production) |
| http://localhost:8025 | Mailpit (captured emails) |

Demo accounts (local only, created by the seed; password = `SEED_DEMO_PASSWORD`, or the one printed by the seed): `admin@demo.tradebridge.local` (super admin), `buyer@demo.tradebridge.local`, `seller@demo.tradebridge.local`. Demo organisations and listings are prefixed **[Demo]** and badged in the UI.

## Tests
```bash
pnpm typecheck
pnpm test                          # unit + API integration (needs Postgres + Redis)
E2E_START_SERVERS=1 pnpm test:e2e  # Playwright, desktop + mobile, with axe
pnpm audit:deps
```
See [documentation/testing.md](documentation/testing.md) for coverage and the latest results.

## Documentation
Start at [documentation/README.md](documentation/README.md). Project rules for contributors and AI agents: [CLAUDE.md](CLAUDE.md).

## Important boundaries
* Demo content is always labelled. No fabricated testimonials, statistics, logos or partnerships.
* Tariff and trade-policy data must be sourced and dated; nothing is hardcoded.
* The platform does not hold customer funds or offer escrow.
* Infrastructure code is a reference; nothing has been deployed.
