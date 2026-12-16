# 03 · Entity relationship model

Source of truth: [`packages/database/prisma/schema.prisma`](../packages/database/prisma/schema.prisma) and the migration in `packages/database/prisma/migrations`. 59 tables are created by the initial migration.

## Core relationships

```mermaid
erDiagram
  USER ||--o{ USER_SESSION : "has (refresh families)"
  USER ||--o{ USER_IDENTITY : "SSO identities"
  USER ||--o{ ORGANIZATION_MEMBER : "belongs via"
  ORGANIZATION ||--o{ ORGANIZATION_MEMBER : has
  ROLE ||--o{ ORGANIZATION_MEMBER : grants
  ROLE ||--o{ ROLE_PERMISSION : ""
  PERMISSION ||--o{ ROLE_PERMISSION : ""
  ORGANIZATION ||--o{ ROLE : "custom roles"
  USER ||--o{ PLATFORM_ROLE_ASSIGNMENT : "staff roles"
  ORGANIZATION ||--o{ INVITATION : issues
  COUNTRY ||--o{ ORGANIZATION : "registered in"
  CURRENCY ||--o{ COUNTRY : ""
  ORGANIZATION ||--|| BUSINESS_PROFILE : ""
  ORGANIZATION ||--o| BUYER_PROFILE : ""
  ORGANIZATION ||--o| SELLER_PROFILE : ""
  ORGANIZATION ||--o{ MANUFACTURING_FACILITY : operates
  MANUFACTURING_FACILITY ||--o{ FACILITY_MEDIA : ""
  ORGANIZATION ||--o{ VERIFICATION_REQUEST : submits
  VERIFICATION_REQUEST ||--o{ VERIFICATION_DOCUMENT : contains
  VERIFICATION_REQUEST |o--o| VERIFICATION_REQUEST : "appeal of"
  ORGANIZATION ||--o{ ATTACHMENT : owns
  ATTACHMENT ||--o{ VERIFICATION_DOCUMENT : ""
  ORGANIZATION ||--o{ ORGANIZATION_CERTIFICATION : holds
  CERTIFICATION ||--o{ ORGANIZATION_CERTIFICATION : ""
  CATEGORY ||--o{ CATEGORY : parent
  CATEGORY ||--o{ PRODUCT : classifies
  ORGANIZATION ||--o{ PRODUCT : sells
  PRODUCT ||--o{ PRODUCT_VARIANT : ""
  PRODUCT ||--o{ PRODUCT_PRICE_TIER : ""
  PRODUCT ||--o{ PRODUCT_IMAGE : ""
  PRODUCT ||--o{ PRODUCT_CERTIFICATION : ""
  ORGANIZATION ||--o{ RFQ : "buys via"
  RFQ ||--o{ RFQ_ITEM : ""
  RFQ ||--o{ RFQ_INVITATION : "invite-only"
  RFQ ||--o{ QUOTATION : receives
  ORGANIZATION ||--o{ QUOTATION : "quotes as seller"
  QUOTATION ||--o{ QUOTATION_REVISION : "immutable revisions"
  QUOTATION ||--o| NEGOTIATION : ""
  NEGOTIATION ||--o{ NEGOTIATION_EVENT : history
  QUOTATION ||--o| PURCHASE_ORDER : "accepted into"
  PURCHASE_ORDER ||--o{ ORDER_ITEM : ""
  PURCHASE_ORDER ||--o{ SHIPMENT : ""
  PURCHASE_ORDER ||--o| REVIEW : "verified review"
  PURCHASE_ORDER ||--o{ DISPUTE : ""
  CONVERSATION ||--o{ CONVERSATION_MEMBER : ""
  ORGANIZATION ||--o{ CONVERSATION_MEMBER : participates
  CONVERSATION ||--o{ MESSAGE : ""
  MESSAGE ||--o{ MESSAGE_ATTACHMENT : ""
  MESSAGE ||--o{ MESSAGE_RECEIPT : "delivery/read"
  USER ||--o{ NOTIFICATION : receives
  USER ||--o{ FAVORITE : saves
  USER ||--o{ SAVED_SEARCH : saves
  ORGANIZATION ||--o{ SUBSCRIPTION : ""
  SUBSCRIPTION ||--o{ INVOICE : ""
  COUNTRY ||--o{ TRADE_POLICY : destination
  TRADE_POLICY ||--o{ TARIFF_RECORD : ""
  ORGANIZATION ||--o{ FRAUD_REPORT : "subject of"
  ORGANIZATION ||--o{ AUDIT_LOG : ""
  USER ||--o{ AUDIT_LOG : actor
```

Not drawn: `PAYMENT_WEBHOOK_EVENT` (idempotency ledger, unique on provider + event id) and `FEATURE_FLAG` (keyed by flag name).

## Ownership, constraints and lifecycle

| Entity group | Tenant owner column | Key constraints / indexes | Deletion policy | Retention |
|---|---|---|---|---|
| users | — (global identity) | unique lower-case email (CHECK), partial index on active sessions | soft delete (`deleted_at`) then anonymise after 30 days (DPDP/GDPR erasure) | account life + 30 d |
| user_sessions | user | unique `refresh_token_hash`; family index | cascade with user; purge expired after 90 d | 90 d |
| organizations | self | unique slug; trigram GIN on display/legal name; `cardinality(capabilities) ≥ 1` | soft delete; financial rows RESTRICT hard delete | life + statutory |
| organization_members | organization_id | unique (org, user) | hard delete on removal (audited) | — |
| roles | organization_id (NULL = system) | partial unique (scope,key) for system, (org,key) for custom | cascade with org | — |
| invitations | organization_id | token hash unique; **partial unique (org,email) WHERE PENDING** | status transitions only | 1 y |
| business/buyer/seller profiles, facilities | organization_id (PK/FK) | identifiers stored as SHA-256 hashes + last4 only | cascade with org | life |
| verification_requests/documents | organization_id | status + submitted index; expiry index; **RLS policy enabled** | documents RESTRICT attachment deletion | ≥ 8 y (KYC/AML norms) |
| attachments | organization_id | unique storage key; sha256 index (duplicate detection) | soft delete, S3 lifecycle | per parent |
| products & children | organization_id | (org, slug) unique; **generated weighted tsvector + GIN**; trigram on name; **partial index for published listings**; CHECK price min ≤ max, MOQ > 0 | soft delete | life |
| rfqs, rfq_items, invitations | buyer_organization_id | open-public partial index; CHECK quantity > 0 | status transitions; cancel not delete | 8 y |
| quotations, revisions, negotiation events | seller_organization_id (+ rfq buyer) | one quotation per (rfq, seller); revisions immutable, unique (quotation, revision); optimistic `version` | never deleted once submitted | 8 y |
| purchase_orders, items, shipments | buyer & seller org | unique po_number; unique idempotency key; CHECK totals ≥ 0 | never hard deleted | 8 y (tax) |
| conversations/messages | via conversation_members (org) | (conversation, created_at) index | soft delete messages | 3 y; **monthly partition** at scale |
| reviews | author/subject org | one review per PO; CHECK rating 1–5 | moderation hides | life |
| subscriptions, invoices, webhook ledger | organization_id | unique provider ids; unique (provider, event id) | RESTRICT | 8 y |
| trade_policies, tariff_records | global reference | (hs, country, effective_from) index; source URL + last verified required | versioned by effective dates | permanent |
| fraud_reports, disputes | subject org | status/time indexes | never deleted | 8 y |
| audit_logs | organization_id (nullable) | unique sequence & hash; **append-only trigger** | never (archive to S3 Object Lock) | ≥ 7 y; **monthly partition** at scale |
| feature_flags | — | key PK | — | — |

All primary keys are UUIDv7 (time-ordered) except reference data (ISO codes) and composite join keys. Foreign keys default to RESTRICT for financial history and CASCADE for owned children.
