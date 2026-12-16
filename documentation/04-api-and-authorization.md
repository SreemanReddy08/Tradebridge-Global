# 04 · API contracts and authorization boundaries

Base path: `/api/v1` (URI versioning). OpenAPI: `/api/docs` in non-production, and [`api/openapi.json`](api/openapi.json) in the repo.

## Conventions
* **Success:** `{ "data": <payload>, "meta"?: { "nextCursor": string|null } }`
* **Error:** `{ "error": { "code": "STABLE_CODE", "message": "Human text", "details"?: [...], "requestId": "…" } }`
  Codes: `UNAUTHENTICATED`, `INVALID_CREDENTIALS`, `ACCOUNT_LOCKED` (423), `REAUTH_REQUIRED`, `FORBIDDEN`, `CSRF_INVALID`, `NOT_FOUND`, `CONFLICT`, `LAST_OWNER`, `VALIDATION_FAILED` (422), `RATE_LIMITED` (429), `INTERNAL_ERROR`.
* **Validation:** shared Zod schemas, `.strict()` objects (unknown fields rejected → no mass assignment).
* **Pagination:** cursor-based (`?cursor=<uuid>&limit≤100`).
* **Request id:** `x-request-id` echoed/generated, included in logs and errors.
* **Auth transport:** HttpOnly cookies; unsafe methods need `X-CSRF-Token` equal to the `tb_csrf` cookie (get one from `GET /auth/csrf`).

## Endpoints (Phase 1)

| Method & path | Guard | Notes |
|---|---|---|
| GET `/auth/csrf` | public | issues CSRF cookie + token |
| POST `/auth/register` | public, 10/min/IP | user + first organisation + owner membership in one transaction |
| POST `/auth/login` | public, 10/min/IP, account lockout | returns `AUTHENTICATED` or `MFA_REQUIRED` + ticket |
| POST `/auth/mfa/verify` | public, 10/min/IP, 5 tries/ticket | TOTP, replay-protected |
| POST `/auth/refresh` | refresh cookie | rotation + reuse detection |
| POST `/auth/logout` | session | revokes the session family |
| GET `/auth/me` | session | user + platform roles/permissions |
| POST `/auth/reauth` | session | step-up (password + TOTP if enabled) |
| POST `/auth/mfa/totp/setup` · `/confirm` · `/disable` | session (`disable` needs reauth) | secret AES-256-GCM encrypted at rest |
| GET/POST `/organizations` | session | list mine / create another org |
| GET/PATCH `/organizations/:orgId` | `org.read` / `org.update` | |
| GET `/organizations/:orgId/members` | `members.read` | |
| PATCH/DELETE `/organizations/:orgId/members/:memberId` | `members.update_role` / `members.remove` | rank checks, last-owner protection, no self-edit |
| GET `/organizations/:orgId/roles` | `members.read` | system + custom roles |
| GET/POST/DELETE `/organizations/:orgId/invitations[/:id]` | `members.read` / `members.invite` | cannot grant a role above own rank |
| GET `/organizations/:orgId/audit-logs` | `org_audit.read` | org-scoped audit view |
| POST `/invitations/accept` | session | email must match invitation; single use |
| GET `/admin/overview`, `/admin/organizations` | `platform.orgs.read` | |
| POST `/admin/organizations/:id/suspend` · `/reinstate` | `platform.orgs.suspend` + **reauth** | reason required, audited |
| GET `/admin/audit-logs`, `/admin/audit-logs/verify` | `platform.audit.read` | chain verification |
| GET `/catalog/categories`, `/catalog/search` | public, 120/min/IP | published listings of active orgs only |
| GET `/health/live`, `/health/ready` | public | readiness checks DB + Redis |

## Authorization model

```
Request → Throttler → CsrfGuard → AuthGuard → OrgPermissionsGuard → PlatformPermissionsGuard → ReauthGuard → handler
```

* **Platform roles** (staff only): `super_admin`, `admin`, `verification_officer`, `compliance_officer`, `support_officer`. Customers never hold platform permissions.
* **Organisation roles** (per org, rank in brackets): `owner` (100), `admin` (80), `procurement_manager` (50), `sales_manager` (50), `member` (20), `viewer` (10). Organisations may add custom roles (schema ready).
* The permission catalogue lives in `packages/security/src/permissions.ts` and is seeded into `permissions` / `role_permissions`; the guard reads from the database so custom roles work without deploys.
* **Resource-level rules** in services: you cannot change your own role, cannot act on a member ranked above you, cannot grant a role above your rank, and an organisation always keeps one owner.
* **Private communications** (Phase 3): staff access to conversation contents will require an explicit, reason-coded, time-boxed access grant that is itself audited; it is not part of any default platform role.

## Planned contracts (Phase 2–3)
`/organizations/:orgId/products` (CRUD, `catalog.write`), `/organizations/:orgId/verification-requests` (+ signed upload URLs, `verification.submit`), `/admin/verification-requests/:id/decision` (`platform.verification.review`), `/organizations/:orgId/rfqs` and `/rfqs/:id/quotations` with explicit state machines (`DRAFT→OPEN→CLOSED/AWARDED/CANCELLED/EXPIRED`; quotation `SUBMITTED→COUNTERED/REVISED→ACCEPTED/REJECTED/WITHDRAWN/EXPIRED`), `/purchase-orders` (idempotency key header), WebSocket gateway `/ws` authenticated by the same session cookie with per-conversation membership checks on subscribe.
