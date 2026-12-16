# 07 · Implementation checklist

Legend: ✅ done and tested · 🟡 written but not executed/verified in the build environment · ⬜ not started.

## Phase 1 — Foundation
- ✅ pnpm + Turborepo monorepo (`apps/web`, `apps/admin`, `apps/api`, `apps/worker`, `packages/*`, `tests/*`, `infrastructure`, `documentation`)
- ✅ Strict TypeScript everywhere; shared config, types and Zod validation packages
- ✅ Prisma schema for all spec entities (59 tables) + reviewed initial migration (FTS, trigram, partial indexes, CHECKs, audit trigger, RLS) + idempotent seed
- ✅ Auth: register, login, lockout, refresh rotation + reuse detection, logout, TOTP MFA, step-up reauth, CSRF, rate limiting
- ✅ Organisations, memberships, invitations (email via BullMQ worker → SMTP), role management with rank rules
- ✅ RBAC (org + platform permissions from DB), deny-by-default guards
- ✅ Hash-chained append-only audit log, org and admin views, chain verification
- ✅ Public catalog: categories + full-text/fuzzy search over published demo products
- ✅ Design system (`packages/ui`), dark/light mode, English/Hindi i18n
- ✅ Landing page with all required sections and GSAP motion, reduced-motion support
- ✅ Dashboard (overview, team, activity, security) and admin console (overview, organisations with suspend/reinstate, audit)
- ✅ Docker Compose for Postgres, Redis, Mailpit (+ app profile)
- 🟡 Dockerfiles for api / worker / web / admin (written, images not built here)
- 🟡 Terraform reference module + dev/staging/prod envs (`terraform fmt` passes; `init/validate` blocked by sandbox network; nothing applied)
- 🟡 GitHub Actions CI (verify, e2e, security scanning, terraform validate, image builds) — runs once pushed
- 🟡 k6 load script (not executed here)

## Phase 2 — Marketplace & verification
- ⬜ KYB verification workflow: document upload (presigned S3, quarantine, malware scan), reviewer queue, decisions, badges, expiry reminders
- ⬜ Seller catalog CRUD, media, price tiers, certifications, bulk import
- ⬜ Public company profiles & product pages (SEO, structured data)
- ⬜ Saved searches, favourites, search facets/filters
- ⬜ OpenSearch migration (only if Postgres FTS limits are hit)

## Phase 3 — Trade workflow
- ⬜ RFQ lifecycle and visibility (public/invited/private), quotations, revisions, negotiation threads
- ⬜ Purchase orders with idempotency, documents, milestone tracking
- ⬜ Real-time messaging (WebSockets), attachments, read receipts, notifications centre
- ⬜ Reviews tied to completed transactions, disputes, fraud reports
- ⬜ Data export & account deletion flows

## Phase 4 — Intelligence & growth
- ⬜ Trade intelligence connectors (see [trade-intelligence.md](trade-intelligence.md))
- ⬜ Supplier–buyer matching with explainable scores
- ⬜ Analytics dashboards (org-level), admin metrics
- ⬜ Subscriptions & billing via a licensed provider (Stripe/Razorpay) — no fund custody

## Phase 5 — Hardening
- ⬜ OAuth/OIDC sign-in & enterprise SSO (SAML), passkeys (WebAuthn)
- ⬜ Penetration test, load test at reference scale, DR game-day
- ⬜ RLS extended to messages and documents in all access paths (FORCE), audit archive to S3 Object Lock
- ⬜ Additional languages and RTL support
