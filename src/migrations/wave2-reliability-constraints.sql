-- Wave 2: reliability & idempotency (PostgreSQL 15+)
-- Run after wave1-integrity-constraints.sql on each environment.

BEGIN;

-- 2.1 HTTP idempotency keys
CREATE TABLE IF NOT EXISTS idempotency_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenantId" uuid NOT NULL,
  "createdDate" timestamp without time zone NOT NULL DEFAULT now(),
  "updatedDate" timestamp without time zone NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  "createdBy" character varying,
  "updatedBy" character varying,
  "idempotencyKey" character varying(128) NOT NULL,
  "requestMethod" character varying(10) NOT NULL,
  "requestPath" character varying(255) NOT NULL,
  status character varying NOT NULL DEFAULT 'IN_PROGRESS',
  "responseStatus" integer,
  "responseBody" jsonb,
  "expiresAt" timestamptz NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "UQ_idempotency_keys_tenant_key_route"
  ON idempotency_keys ("tenantId", "idempotencyKey", "requestMethod", "requestPath");

CREATE INDEX IF NOT EXISTS "IDX_idempotency_keys_key"
  ON idempotency_keys ("idempotencyKey");

CREATE INDEX IF NOT EXISTS "IDX_idempotency_keys_expires"
  ON idempotency_keys ("expiresAt");

-- 2.3 Webhook delivery dedup by business reference
ALTER TABLE webhook_deliveries
  ADD COLUMN IF NOT EXISTS "referenceId" character varying(64);

UPDATE webhook_deliveries d
SET "referenceId" = COALESCE(
  d.payload #>> '{data,outboundId}',
  d.payload #>> '{data,inboundId}',
  d.payload #>> '{data,shipmentId}',
  'legacy-' || d.id::text
)
WHERE d."referenceId" IS NULL;

ALTER TABLE webhook_deliveries
  ALTER COLUMN "referenceId" SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "UQ_webhook_deliveries_endpoint_event_ref"
  ON webhook_deliveries ("tenantId", "webhookEndpointId", event, "referenceId");

-- 2.4 Partner API warehouse scope on api_keys
ALTER TABLE api_keys
  ADD COLUMN IF NOT EXISTS "warehouseIds" text;

-- 2.6 Inventory ledger enrichment
ALTER TABLE inventory_transactions
  ADD COLUMN IF NOT EXISTS "beforeQty" integer,
  ADD COLUMN IF NOT EXISTS "afterQty" integer,
  ADD COLUMN IF NOT EXISTS "referenceType" character varying(64),
  ADD COLUMN IF NOT EXISTS "referenceId" uuid;

CREATE INDEX IF NOT EXISTS "IDX_inventory_transactions_reference"
  ON inventory_transactions ("referenceId")
  WHERE "referenceId" IS NOT NULL;

COMMIT;
