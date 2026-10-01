# Enterprise WMS API

NestJS modular monolith portfolio: inbound → inventory → outbound → billing → partner webhooks, with outbox + BullMQ hardening.

**Demo goal:** clone → compose up → seed → hit Swagger in under 15 minutes.

## Quick start (< 15 min)

```bash
# 1) deps
cp .env.example .env
yarn install

# 2) infra (Postgres + Redis)
yarn compose:up
# or: docker compose -f docker/docker-compose.yml up -d

# 3) API
yarn dev
# → http://localhost:4001/swagger
# → Partner docs: http://localhost:4001/api/v1/docs
# → Health: http://localhost:4001/health/live

# 4) seed admin (if script available)
yarn seed:admin
```

Default local DB from `.env.example`: `postgres://wms:wms@localhost:5432/wms_dev`.

## What to demo

| Flow | Path |
|------|------|
| Auth | `POST /api/client/auth/login` → JWT |
| Inbound receive/QC/putaway | `/api/client/inbound/*` |
| Numbering configs | `/api/client/numbering-configs` |
| Outbound allocate→ship | `/api/client/outbound/*` |
| Wave / pick assign | `/api/client/wave/*` |
| Handover to carrier | `/api/client/handover/sessions/*` (incl. `/scan`) |
| Billing contract + invoice | `/api/client/billing/*` |
| Dashboard / reports | `/api/client/dashboard/*`, reporting routes |
| Partner API key | `X-Api-Key` on `/api/v1/*` |
| Webhooks | Client webhook endpoints; delivery via BullMQ |
| Observability | `/health/live`, `/health/ready`, `/metrics` |

## Handover scan → ship (M17)

- Scan container barcode on handover session → ship ACTIVE pack container, then attach
- Routes: `POST /api/client/handover/sessions/:id/scan`

## Wave + pick assign (M16)

- Create wave from allocated outbounds → **release** PENDING pick tasks → **assign** picker
- Routes: `/api/client/wave/*`

## Short-pick reallocate / backorder (M15)

- Partial allocate → `PARTIALLY_ALLOCATED`; line `backorderQuantity`
- Short-pick `onShort`: **REALLOCATE** (retry soft-reserve) or **BACKORDER**

## Pack-driven ship (M14)

- Pack creates a **ship container** and stamps staging stock onto it
- Ship deducts by **container inventory** (optional `containerIds` for partial)

## Outbound realism (M13)

- Allocate **FIFO | FEFO**; optional **partial allocate** when stock short
- **Short-pick** with `quantity` on pick; pack **line contents**
- **Shipment** on ship + **handover** session to carrier

## Floor integrity (M12)

- Auto document numbers via **numbering configs** (optional `referenceNumber` on create)
- **QC** after receive: PASS → putaway; FAIL → `QA_HOLD`; DAMAGE → `DAMAGED`
- Putaway **suggest**: prefer same-product STORAGE, else empty/light bins

## Hardening (M11)

- Critical events written to **outbox** then published by cron (survive restart)
- Webhook HTTP delivery via **BullMQ** (retry + backoff)
- Billing listeners **idempotent** on `referenceId`
- CORS allowlist: `CORS_ORIGINS` (not `*`)
- Refresh tokens stored **hashed** (see member-auth)

Details: [docs/architecture/OVERVIEW.md](docs/architecture/OVERVIEW.md) · [ADR-001](docs/architecture/ADR-001-outbox-webhook-queue.md) · [CI/CD](docs/CICD.md)

## Phase docs (study roadmap)

Sibling study notes / roadmap (do not copy business logic):

- `ape_wms_api/docs/phase-1/` … `phase-4/ROADMAP.md`

## Scripts

```bash
yarn dev          # watch
yarn build
yarn lint         # eslint --fix (local)
yarn lint:check   # eslint, no --fix (same as GitHub CI)
yarn test         # unit
yarn test:e2e     # health + partner smoke (needs DB/Redis)
yarn compose:up
```

## CI/CD

PR → **CI** (lint/unit/e2e/build). Merge `develop` → **CD DEV** (image tag = git SHA, rolling update). Tag `vX.Y.Z` → **CD PROD** (GitHub Environment approval).

Hướng dẫn test trên GitHub Actions và EKS: [docs/CICD.md](docs/CICD.md).

## Stack

NestJS 11 · TypeORM · PostgreSQL · Redis · BullMQ · JWT · Swagger · Prometheus metrics
