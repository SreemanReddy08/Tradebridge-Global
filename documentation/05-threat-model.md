# 05 · Threat model

Method: STRIDE over the data-flow in [02-architecture](02-architecture.md). Status: ✅ implemented and tested · 🟡 partially / designed · ⬜ planned.

## Assets
Business identity and KYB documents · RFQs, quotations and negotiation history (commercially sensitive) · messages · user credentials and sessions · audit trail · payment/subscription records.

## Trust boundaries
Internet → CloudFront/WAF → ALB → web/admin → API → PostgreSQL/Redis/S3; staff → admin portal; worker → SMTP.

## Key threats and mitigations

| # | Threat | STRIDE | Mitigations | Status |
|---|---|---|---|---|
| T1 | **Broken access control** (IDOR on org resources) | E, I | Deny-by-default global guard; org membership resolved per request from route `:orgId`; services always scope by the verified org; ids never trusted from body; 404 for non-members | ✅ tests: `tenancy.int.test.ts` |
| T2 | **Cross-tenant data leak** via search, joins or caching | I | Public search only returns PUBLISHED products of ACTIVE orgs; no per-tenant data cached in shared keys; RLS policy on verification documents as defence in depth; planned RLS on messages | ✅ / 🟡 |
| T3 | **Privilege escalation inside an org** | E | Role ranks; cannot grant above own rank, edit self, or remove last owner | ✅ tested |
| T4 | **Account takeover**: credential stuffing / brute force | S | Argon2id; per-IP throttling (Redis, shared across tasks); per-account lockout; generic errors; uniform timing for unknown users; TOTP MFA; WAF rate rule on `/api/v1/auth/*` | ✅ tested (lockout, 429) |
| T5 | **Session theft / replay** | S | HttpOnly + SameSite cookies, `__Host-` prefix in prod; 15-min access tokens; server-side session check; refresh rotation with family revocation on reuse | ✅ tested |
| T6 | **CSRF / login CSRF** | T | Double-submit token + Origin allow-list on all unsafe methods | ✅ tested |
| T7 | **XSS** | T, I | React escaping; strict nonce-based script CSP with `strict-dynamic`; no `dangerouslySetInnerHTML`; email templates HTML-escape and reject non-http(s) links | ✅ (CSP header asserted in E2E) |
| T8 | **SQL injection** | T | Prisma parameterisation; raw SQL only via tagged `Prisma.sql` | ✅ injection probe test |
| T9 | **Fraudulent suppliers** | S | KYB workflow with document review, duplicate detection via identifier hashes and file sha256, risk signals, precise badges, suspension; fraud reports & disputes tables | 🟡 schema + suspension done; workflow Phase 2 |
| T10 | **Malicious documents** (malware, polyglots) | T | Upload to quarantine prefix via presigned URL with size/MIME limits → async malware scan (worker, ClamAV/GuardDuty Malware Protection for S3) → promote on CLEAN; never served inline; short-lived signed downloads | 🟡 designed (scan status column, lifecycle rule) |
| T11 | **Insider threat** (staff misuse) | E, R | Least-privilege platform roles; step-up reauth for suspensions/admin grants; reason-coded actions; append-only hash-chained audit; no default staff access to private messages; admin portal behind WAF IP allow-list | ✅ / 🟡 |
| T12 | **Audit tampering** | R | DB trigger blocks UPDATE/DELETE/TRUNCATE; hash chain verification; planned S3 Object Lock archive | ✅ tested |
| T13 | **SSRF** | I | API makes no user-controlled outbound requests in Phase 1; future fetchers (registry lookups, URL previews) go through an allow-listed egress client that blocks private/link-local ranges | 🟡 |
| T14 | **Secrets exposure** | I | Secrets only in Secrets Manager/KMS; env validated at boot; server-only packages throw if bundled for the browser; log redaction of sensitive keys; gitleaks in CI | ✅ |
| T15 | **DoS / API abuse / scraping** | D | WAF managed rules + Bot Control; Redis rate limits; body size limit 256 KB; cursor pagination with max page size; autoscaling | ✅ / 🟡 |
| T16 | **Payment fraud / webhook forgery** | S, T | No custody of funds; signed webhook verification; idempotent `payment_webhook_events` ledger | 🟡 schema |
| T17 | **Spam / abusive messaging** | D | Rate limits per sender, new-account limits, abuse reports, verified-only messaging options | ⬜ Phase 3 |

## Privacy
Designed for GDPR and India's DPDP Act: data minimisation (tax identifiers stored as hashes + last 4), purpose-bound retention (see ERD table), erasure via anonymisation, data export endpoint (Phase 3), consent records for marketing (Phase 3), regional hosting in `ap-south-1`. SOC 2 / ISO 27001 *readiness* (controls mapping) is a goal; no certification is claimed.
