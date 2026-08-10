# ADR-001: Transactional Outbox + BullMQ Webhook Delivery

## Status

Accepted (M11 Hardening)

## Context

Inbound/outbound previously emitted in-process `EventEmitter2` events. A process crash after DB commit but before listeners ran could drop billing lines or webhook deliveries. Synchronous axios in the request path also blocked and lacked retry.

## Decision

1. **Outbox table** (`outbox_messages`) written in the same `@Transactional()` as the domain change for critical events (`inbound.received`, `outbound.shipped`, `picking.completed`).
2. **Publisher cron** (every 5s) marks rows `PUBLISHED` and emits to existing `@OnEvent` listeners — no Kafka.
3. **BullMQ** queue `webhook-delivery` performs HTTP delivery with 5 attempts + exponential backoff; Redis-backed so jobs survive restart.
4. **Idempotency**: outbox `idempotencyKey` unique; billing skips duplicate `(eventType, referenceId)`; webhook skips if SUCCESS delivery already exists for the same reference.

## Consequences

- Slight delay (≤5s) before listeners run after commit.
- Requires Redis for webhook workers (compose already provides Redis).
- Non-critical events (e.g. `lpn.stored`) may stay in-process until needed.
