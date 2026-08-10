# Architecture Changelog

## M11 — Hardening (feat/hardening)

- Outbox entity + `OutboxService.enqueue` + cron publisher
- Critical inbound/outbound events via outbox
- BullMQ webhook delivery with retry/backoff
- Idempotent billing `recordHandlingEvent`
- CORS allowlist via `CORS_ORIGINS`
- E2E smoke (health + partner 401) + CI postgres/redis services
- ADR-001 + portfolio README

## M10 — Partner

- API keys, `/api/v1`, webhook endpoints/deliveries

## M9 — Reporting

- Dashboard KPIs + inventory/billing reports

## M8 — Billing

- Contracts, billing events, invoices, payments, storage snapshot cron

## M7–M5

- Outbound allocate/pick/pack/ship; inbound receive/putaway; inventory
