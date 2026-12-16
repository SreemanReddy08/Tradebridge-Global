# Trade intelligence (design)

Goal: help Indian exporters and overseas buyers find opportunities with **sourced, dated, explainable** data. Nothing is hardcoded — in particular there is **no universal India–USA tariff number**; duties depend on HS code, origin rules, trade remedies and current policy, and change.

## Sources (connectors, Phase 4)
| Data | Candidate source | Notes |
|---|---|---|
| Tariffs by HS code | WTO Tariff Download Facility / ITC Market Access Map, USITC HTS for US lines | Store `source`, `retrieved_at`, `effective_from`, `legal_reference` |
| Trade flows | UN Comtrade, DGCI&S (India) | Annual/monthly aggregates only |
| Trade remedies & sanctions | Official notices (DGTR, USITC/ITA), OFAC/UN lists | Screening is assistance, not legal advice |
| FX rates | RBI reference rates / ECB | `exchange_rates` table with source + date |

## Data model
`trade_policies` and `tariff_records` are in the schema today and carry source, retrieval timestamp and validity window. `exchange_rates`, `trade_statistics` and `market_insights` will be added with the same provenance columns when their connectors are built. Ingestion jobs run in the worker, are idempotent per (source, period) and never overwrite history.

## Presentation rules
* Every figure shows its source and "as of" date and is labelled *indicative*.
* Missing or stale data is shown as unavailable, never estimated silently.
* Matching scores (supplier ↔ buyer) list their contributing factors (category, certifications, capacity, verification level, response history) so users can see why a match was suggested.
