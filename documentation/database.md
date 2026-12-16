# Database

PostgreSQL 17 + Prisma 7 (`prisma-client` generator, `@prisma/adapter-pg`). Schema: `packages/database/prisma/schema.prisma`.

## Local setup
```bash
pnpm infra:up            # postgres (with pg_trgm, citext + a tradebridge_test DB), redis, mailpit
cp .env.example .env     # fill secrets (see comments); copy to packages/database/.env as well
pnpm db:generate && pnpm db:deploy && pnpm db:seed
```
`SEED_DEMO_PASSWORD` sets the demo users' password; if empty a random one is printed once.

## Conventions
* UUIDv7 primary keys (time-ordered, index friendly), `created_at/updated_at`, soft delete via `deleted_at` where business records must be retained.
* Money is `BIGINT` minor units + ISO 4217 `currency_code` FK. Never floats.
* Enumerations as Postgres enums for state machines; CHECK constraints for ranges (ratings 1–5, quantities > 0, MOQ ≤ max).
* Search: generated weighted `tsvector` on products + GIN; trigram GIN on product names and organisation names.
* Partial indexes for hot paths: published products, open public RFQs, active sessions, unique pending invitations.

## Migrations — rules
1. Create with `pnpm --filter @tradebridge/database exec prisma migrate dev --create-only --name <name>` and **review the SQL**.
2. Prisma does not model the raw objects added in `20261216202806_init` (generated `search_vector`, GIN/trigram/partial indexes, CHECKs, audit trigger, RLS). If a generated migration tries to drop any of them, delete those statements.
3. Apply with `prisma migrate deploy` (CI and production). Never run `migrate reset` or `db push` against shared environments.
4. Expand → migrate → contract for breaking changes; backfills run as batched worker jobs.

## Row-level security
Enabled (not forced) on `verification_documents` with a policy keyed on `app.current_org_id`. The API's primary isolation is service-level scoping (tested); RLS is defence in depth and will be extended (and FORCEd for the app role) to messages and documents in Phase 5.

## Audit log
`audit_logs` is append-only: a trigger rejects UPDATE/DELETE/TRUNCATE. Each row stores `prev_hash` and `hash` (SHA-256 over canonical JSON); inserts serialise on an advisory lock. `GET /api/v1/admin/audit-logs/verify` re-computes the chain.

## Scale plan
Partition `audit_logs`, `messages` and `notifications` (and a future `search_events` table) by month once they pass ~50 M rows (pg_partman); read replicas via RDS Proxy reader endpoint for search/analytics; PITR (35 days prod) + AWS Backup daily/monthly.
