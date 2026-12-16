# Security

See [05-threat-model.md](05-threat-model.md) for threats and status.

## Controls in place (tested)
* **Passwords:** Argon2id (`@node-rs/argon2`, m=19 MiB, t=2), minimum 12 characters, maximum 128, lockout after 5 failures for 15 min.
* **Sessions:** short-lived JWT access cookie + opaque rotating refresh token (hashed in DB). Reuse of a rotated refresh token revokes the whole session family. Cookies are HttpOnly, SameSite (Lax/Strict) and `__Host-`/`__Secure-` prefixed when `COOKIE_SECURE=true` (required in production).
* **MFA:** TOTP (RFC 6238) with AES-256-GCM encrypted secrets, replay prevention, MFA tickets in Redis with attempt caps.
* **Step-up auth:** sensitive admin actions require re-authentication within 10 minutes.
* **CSRF:** double-submit token + Origin allow-list on all state-changing requests.
* **Headers:** nonce-based CSP with `strict-dynamic` (web + admin), HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, frame-ancestors none; admin sends `X-Robots-Tag: noindex`. `style-src 'unsafe-inline'` is kept because Next.js/Radix inject inline styles; scripts remain nonce-only.
* **Rate limiting:** Redis-backed (shared across instances) global, auth and search limits; WAF rate rule in front.
* **Validation:** strict Zod schemas on every input; 256 KB body limit; Prisma parameterisation.
* **Tenant isolation:** membership resolved per request; non-members get 404; role-rank rules.
* **Audit:** hash-chained append-only log of security and admin events.
* **Secrets:** never in the repo or the browser bundle. Server-only packages throw if imported in a browser build. Logs redact passwords, tokens, secrets, cookies and authorization headers.

## Secrets management
Local: `.env` (gitignored) generated from `.env.example`. AWS: Secrets Manager (KMS CMK) injected into ECS tasks as secrets; RDS master password managed by RDS; database URL built at boot from `DATABASE_SECRET` + `DATABASE_HOST` with `sslmode=require`.

## Scanning
CI runs `pnpm audit --audit-level=high`, gitleaks, CodeQL, Trivy (config + images). Dependabot keeps npm, Actions, Docker and Terraform up to date.

## Responsible disclosure
Report vulnerabilities privately to the security contact configured for the deployment (placeholder: `security@<your-domain>`). Do not open public issues for security bugs.

## Out of scope by design
The platform does not hold customer funds or operate escrow; payments go through licensed providers. Tariff/duty information is always sourced, dated and labelled indicative — never hardcoded.
