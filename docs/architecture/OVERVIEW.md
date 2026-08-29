# Architecture Overview — Enterprise WMS API

Portfolio NestJS modular monolith: warehouse ops (inbound/outbound/inventory), billing, reporting, partner webhooks.

## Layers

| Layer | Path | Role |
|-------|------|------|
| Bootstrap | `src/main.ts`, `src/app.module.ts` | CORS allowlist, Swagger, global pipes/filters |
| Domains | `src/domains/primary/**` | TypeORM entities + repos |
| Client API | `src/modules/client/**` | JWT ops UI (`/api/client`) |
| Partner API | `src/modules/partner/**` | API-key (`/api/v1`) |
| Platform | `src/modules/platform/**` | `/health`, `/metrics` |
| Outbox | `src/modules/outbox/**` | Transactional event write |
| Queue | `src/modules/queue/**` | BullMQ webhook delivery |
| Schedule | `src/modules/schedule/**` | Cron: storage snapshot, outbox publisher |

## Critical events (M11)

Domain writes enqueue into `outbox_messages` (same DB transaction). Cron every 5s publishes via `EventEmitter2` → billing/webhook listeners.

| Event | Writer | Consumers |
|-------|--------|-----------|
| `inbound.received` | InboundService → outbox | BillingListener, WebhookService |
| `outbound.shipped` | OutboundService → outbox | BillingListener, WebhookService |
| `picking.completed` | OutboundService → outbox | (reserved) |
| `lpn.stored` | InboundService (in-process) | non-critical |

Webhook HTTP POST runs in BullMQ (`webhook-delivery`) with exponential backoff.

## Docs map (Phase 1–4)

Learning notes live alongside the reference roadmap in the sibling study repo:

- Phase 1–4 roadmap: `ape_wms_api/docs/phase-4/ROADMAP.md`
- This portfolio ADR: [ADR-001 Outbox + Webhook Queue](./ADR-001-outbox-webhook-queue.md)
- Changelog: [CHANGELOG.md](./CHANGELOG.md)
- CI/CD (GitHub Actions + EKS): [../CICD.md](../CICD.md)

## Security notes (audit)

- CORS uses `CORS_ORIGINS` allowlist — not `*`.
- Refresh tokens stored as hashes (`securityHelper.hash`), never plaintext.
- Partner routes require `X-Api-Key` + scope checks.
