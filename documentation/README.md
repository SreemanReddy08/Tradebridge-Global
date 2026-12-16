# TradeBridge Global documentation

| Document | What it covers |
|---|---|
| [01 Product requirements](01-prd.md) | Problem, users, scope by phase, acceptance criteria |
| [02 Architecture](02-architecture.md) | System design, technology decisions and versions, assumptions |
| [03 Entity relationship model](03-erd.md) | ERD, cardinality, ownership, indexes, retention and deletion |
| [04 API and authorization](04-api-and-authorization.md) | API contract conventions, endpoints, authorization boundaries |
| [05 Threat model](05-threat-model.md) | STRIDE analysis and mitigations |
| [06 Design system](06-design-system.md) | Tokens, components, motion, accessibility |
| [07 Implementation checklist](07-implementation-checklist.md) | What is done, what is next, by phase |
| [Database](database.md) | Setup, migrations, raw-SQL objects, partitioning, RLS, backups |
| [Security](security.md) | Controls implemented, secrets, responsible disclosure |
| [Deployment](deployment.md) | Environments, AWS reference architecture, release process |
| [Testing](testing.md) | Test pyramid, how to run each suite, latest results |
| [Trade intelligence rules](trade-intelligence.md) | Data rules for tariffs and policies (Phase 4) |
| [OpenAPI](api/openapi.json) | Generated from the running API (`pnpm --filter @tradebridge/api openapi`) |
