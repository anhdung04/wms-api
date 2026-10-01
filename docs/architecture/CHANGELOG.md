# Architecture Changelog

## M17 — Handover scan → ship (feat/handover-scan-ship)

- `POST /handover/sessions/:id/scan` with container **barcode**
- ACTIVE container → pack-driven `OutboundService.ship({ containerIds })` then attach detail
- Already SHIPPED container → attach existing shipment (no re-ship)
- Detail stores optional `containerId`; outbox `handover.container_scanned`

## M16 — Wave + pick-task assign (feat/wave-pick-assign)

- `Wave` groups ALLOCATED / PARTIALLY_ALLOCATED outbounds
- Release creates **PENDING** `pick_tasks` (from→STAGING) + outbox `wave.released`
- Assign picker (`assigneeMemberId`) to pending tasks; complete wave when none pending
- Outbound pick completes existing PENDING task when present (else creates as before)
- Permission `OUTBOUND.WAVE`

## M15 — Partial status + short-pick REALLOCATE / BACKORDER (feat/short-pick-reallocate)

- Statuses: `PARTIALLY_ALLOCATED`, `BACKORDER`; line field `backorderQuantity`
- Allocate from `PENDING | PARTIALLY_ALLOCATED | BACKORDER`; remaining = requested − allocated − backorder
- Partial allocate → `PARTIALLY_ALLOCATED` when lines not fully filled
- Pick `onShort`: `REALLOCATE` (default) tries soft-reserve again; `BACKORDER` records shortfall
- Failed reallocate → mark open gap as backorder; pick wave ends `PICKED` so pack can proceed on picked qty

## M14 — Pack-driven ship (feat/pack-driven-ship)

- Ship container entity; pack creates ACTIVE container + stamps staging stock (`inventory.containerId`)
- Pack qty must equal picked; `InventoryService.assignToContainer`
- Ship deducts **container inventory** (not raw pick allocations); optional `containerIds`
- Allocation → `SHIPPED`; outbox `outbound.shipped` includes `containerIds`

## M13 — Outbound realism (feat/outbound-realism)

- Allocate `strategy` FIFO|FEFO + optional `allowPartial` short-allocate
- Short-pick via pick `quantity` < allocated (`SHORT_PICKED` + outbox)
- Pack contents (`pack_items`); auto from PICKED allocations when omitted
- Shipment record on ship (carrier/tracking); thin handover sessions
- Outbox: `picking.short_picked`, `handover.completed`; enrich `outbound.shipped`

## M12 — Floor integrity (feat/floor-integrity)

- Numbering config + auto `referenceNumber` on inbound/outbound create
- QC gate after receive (PASS / FAIL→QA_HOLD / DAMAGE→DAMAGED) before putaway
- Putaway location suggest (same product → empty/light STORAGE)
- Outbox event `inbound.checked`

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
