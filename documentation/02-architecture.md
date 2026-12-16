# 02 · Architecture and technology decisions

## System overview

```mermaid
flowchart LR
  subgraph Edge
    CF[CloudFront + WAF]
  end
  subgraph VPC[AWS VPC]
    ALB[ALB]
    subgraph ECS[ECS Fargate · private subnets]
      WEB[apps/web · Next.js]
      ADM[apps/admin · Next.js]
      API[apps/api · NestJS modular monolith]
      WRK[apps/worker · BullMQ]
    end
    subgraph Data[data subnets · no internet]
      PROXY[RDS Proxy] --> PG[(RDS PostgreSQL 17)]
      REDIS[(ElastiCache Redis)]
    end
    S3[(S3 documents · SSE-KMS)]
  end
  Browser -->|HTTPS| CF --> ALB
  ALB --> WEB & ADM
  WEB -->|/api rewrite| API
  ADM -->|/api rewrite| API
  API --> PROXY
  API --> REDIS
  WRK --> REDIS
  API --> S3
  WRK -->|SMTP / SES| Mail[(Email)]
```

* **The browser only talks to its own origin.** Next.js rewrites `/api/*` to the API service, so session cookies are first-party, the API origin is not exposed, and no secret ever reaches client bundles.
* **Modular monolith.** `apps/api` is split into domain modules (`auth`, `organizations`, `audit`, `admin`, `catalog`, `notifications`, `health`) with no cross-module database access except through services. Extraction candidates later: notifications, search, messaging.
* **Async work** goes through BullMQ queues in Redis (retries with exponential backoff; failed jobs retained as a dead-letter set).

## Repository layout

```
apps/web        Public site + customer workspace (Next.js App Router)
apps/admin      Staff portal (separate hostname, WAF IP allow-list)
apps/api        NestJS REST API, OpenAPI at /api/docs (non-prod)
apps/worker     BullMQ consumers (email now; scanning, matching later)
packages/database    Prisma schema, migrations, seed, server-only client
packages/security    Permission catalogue (browser-safe) + ./server crypto helpers
packages/validation  Zod schemas shared by browser (UX) and API (enforcement)
packages/types       Shared API contract types
packages/ui          Design tokens, primitives, motion helpers, API client
packages/config      tsconfig bases
infrastructure       Docker, Docker Compose, Terraform (AWS reference)
tests/e2e, tests/load
```

Server-only packages (`@tradebridge/database`, `@tradebridge/security/server`) resolve to a module that **throws** under non-Node conditions, so an accidental browser import fails the build instead of leaking code.

## Technology versions (verified against the npm registry on 2026-12-16)

| Area | Choice | Version | Note |
|---|---|---|---|
| Runtime | Node.js | 22 LTS | |
| Language | TypeScript | 6.0.3 | **TS 7.0 (native) not used**: it ships no JS compiler API yet, which Next.js type-checking and the Nest toolchain require. Revisit when supported. |
| Web | Next.js / React | 16.5.2 / 19.3.1 | App Router, Turbopack, `proxy.ts` for nonce CSP |
| Styling | Tailwind CSS | 4.3.5 | CSS-first tokens in `packages/ui` |
| Components | Radix (`radix-ui`) + shadcn/ui-style primitives | 1.9.0 | Primitives authored in-repo (shadcn approach) |
| Motion | GSAP + @gsap/react | 3.15.1 / 2.1.2 | `useGSAP` scoped contexts, ScrollTrigger |
| Data | TanStack Query / Table | 5.108 / 9.3 | Table v9 `useTable` + `tableFeatures` API |
| Forms | React Hook Form + Zod | 7.93 / 4.6 | Shared schemas |
| State | Zustand | 5.1 | UI state only (active org) |
| Charts | Recharts | 3.11 | |
| API | NestJS | 12.7 | ESM; Express platform |
| ORM | Prisma | 7.10.1 | `prisma-client` generator + `@prisma/adapter-pg`. 8.0 is RC only. |
| DB | PostgreSQL | 17 (Docker), 16+ supported | pg_trgm, generated tsvector |
| Queue/cache | Redis 7 + BullMQ 6 + ioredis 6 | | |
| Auth crypto | @node-rs/argon2 (Argon2id), jose (JWT), otplib 13 (TOTP) | | |
| Tests | Vitest 5, Supertest, Playwright 1.66 + axe-core | | |

## Key decisions (ADR summaries)

1. **Cookie sessions, not bearer tokens in JS.** Short-lived (15 min) HS256 access JWT in an HttpOnly `SameSite=Lax` cookie; opaque refresh token (hashed at rest) in an HttpOnly `SameSite=Strict` cookie scoped to `/api/v1/auth`. Every request also checks the session row so revocation is immediate.
2. **Refresh rotation with reuse detection.** Each refresh rotates the token; replaying a rotated token (outside a 10 s concurrency grace) revokes the whole session family and writes an audit entry.
3. **Double-submit CSRF + Origin allow-list** on every unsafe method, including login/registration.
4. **Deny by default.** A global `AuthGuard` protects every route unless `@Public()`; tenant routes declare `@RequireOrgPermissions(...)`; staff routes `@RequirePlatformPermissions(...)`; sensitive ones `@RequireReauth()`.
5. **Tenant boundary = route `:orgId` + membership lookup.** Non-members get 404 (no existence oracle); members without permission get 403. Organisation ids are never accepted from request bodies.
6. **Tamper-evident audit.** Written in the same transaction as the action; SHA-256 hash chain; UPDATE/DELETE/TRUNCATE blocked by trigger; verification endpoint.
7. **Money** is `BigInt` minor units + ISO-4217 code; quantities `DECIMAL(18,3)`. No floats in storage or arithmetic.
8. **Search** starts on PostgreSQL (generated weighted `tsvector` + `pg_trgm` word similarity). OpenSearch only when measured need appears; pgvector later for semantic matching.
9. **Nonce-based CSP** via Next.js `proxy.ts` (pages render dynamically as a consequence). `style-src 'unsafe-inline'` is retained for React/Radix style attributes; scripts are strict.
10. **No escrow / no funds held.** Billing tables model subscriptions and invoices with a provider-agnostic idempotent webhook ledger.

## Assumptions
* Primary region `ap-south-1` (Mumbai) for data residency proximity to Indian suppliers; CloudFront serves global buyers.
* Email via SMTP (Mailpit in dev; Amazon SES in AWS).
* Admin portal lives on its own hostname behind a WAF IP allow-list; in local dev both apps share `localhost` cookies (ports do not isolate cookies), which is acceptable for development only.
* Official registry integrations (GSTIN/IEC lookups, sanctions screening) require commercial agreements; development adapters will be clearly labelled until then.
