# 01 · Product requirements (concise)

**Product:** TradeBridge Global. *Connecting Indian Businesses to Global Opportunities.*

## Problem
International buyers struggle to find and verify reliable Indian suppliers; Indian manufacturers (especially SMEs/MSMEs) struggle to reach genuine international buyers. Communication, negotiation, compliance documentation and trust signals are fragmented, and fraud (fake suppliers, fake inquiries, payment scams) is common.

## Users
| Persona | Organisation capability | Primary jobs |
|---|---|---|
| International buyer / procurement manager | BUYER | Discover suppliers, compare, issue RFQs, negotiate, raise POs |
| Indian manufacturer / exporter / wholesaler / MSME | SELLER | Maintain storefront & catalogue, respond to RFQs, quote, manage buyers |
| Organisation owner / team member | either | Manage team, roles, settings |
| Verification, compliance, support officers; administrators | platform staff | KYB review, moderation, disputes, audit, policy data |

An organisation can be both BUYER and SELLER. Business types (manufacturer, exporter, wholesaler…) are descriptive attributes, not permissions.

## Principles
1. **Trust is precise**: badges state exactly what was verified and when; never imply performance guarantees.
2. **No fabricated data**: demo content is labelled; no invented statistics, testimonials or tariff rates.
3. **Small businesses first**: essential discovery and RFQ response stay free.
4. **Security by default**: deny-by-default authorization enforced on the server, tenant isolation tested.
5. **No custody of funds**: payments only via licensed partners; no escrow.

## Scope by phase
| Phase | Scope | Status |
|---|---|---|
| 1 Core foundation | Monorepo, schema, auth (+MFA), orgs, RBAC, audit, design system, landing page, infra foundation | **Implemented** (see checklist) |
| 2 Functional marketplace | Onboarding profiles, catalogue CRUD, discovery filters, KYB workflow with uploads, RFQ + quotation workflows | Schema ready; search endpoint live |
| 3 Business operations | Buyer/seller/admin dashboards in full, WebSocket messaging, notifications, matching engine, analytics | Planned |
| 4 Trade expansion | Trade intelligence, landed-cost estimator, more languages, billing, PO workflows, integrations | Planned |
| 5 Hardening | Pen-test, load tests at reference load, DR drills, production readiness | Planned |

## Phase 1 acceptance (met)
- A buyer and a supplier can each register a business organisation (UI + API), sign in, enable TOTP MFA, invite colleagues with scoped roles, and see their organisation's audit activity.
- A platform administrator can view organisations, suspend/reinstate with a recorded reason and step-up re-authentication; the action appears in the tamper-evident audit trail and members lose access immediately.
- A cross-tenant user receives 404 for every other organisation's resources (tested).

## Final product acceptance (target, end of Phase 3)
The 12-step flow in the master brief: buyer and manufacturer register → admin reviews KYB → manufacturer publishes → buyer discovers → RFQ → quotation → secure negotiation → acceptance → PO generated → dashboards updated → admin actions audited. Phase 1 delivers steps 1, 2, 5 (search over published listings) and 12; the schema for steps 3–11 is in place.

## Non-functional targets (to be validated by measurement, not claimed)
LCP < 2.5 s p75 · INP < 200 ms · CLS < 0.1 · API read p95 < 300 ms at the reference load in `tests/load/api-read.js` (50 VUs) · 99.9 % availability · WCAG 2.2 AA.
