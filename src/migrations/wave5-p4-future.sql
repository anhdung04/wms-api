-- Wave 5: P4 future (location capacity, reverse-ship support, ADS snapshots, partner audit)
-- Run after wave4-cycle-count.sql on each environment.

BEGIN;

-- Location pallet capacity (M18)
ALTER TABLE locations
  ADD COLUMN IF NOT EXISTS "maxPallets" integer,
  ADD COLUMN IF NOT EXISTS "currentPallets" integer NOT NULL DEFAULT 0;

-- Handover carrier reject audit
ALTER TABLE handover_details
  ADD COLUMN IF NOT EXISTS "rejectedAt" timestamptz,
  ADD COLUMN IF NOT EXISTS "rejectReason" character varying(500);

-- Product/customer grain storage snapshots for ADS billing
CREATE TABLE IF NOT EXISTS storage_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenantId" uuid NOT NULL,
  "createdDate" timestamp without time zone NOT NULL DEFAULT now(),
  "updatedDate" timestamp without time zone NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  "createdBy" character varying,
  "updatedBy" character varying,
  "snapshotDate" date NOT NULL,
  "customerId" uuid NOT NULL,
  "warehouseId" uuid NOT NULL,
  "productId" uuid NOT NULL,
  quantity numeric NOT NULL DEFAULT 0,
  "palletCount" numeric,
  cbm numeric,
  weight numeric
);

CREATE INDEX IF NOT EXISTS "IDX_storage_snapshots_tenant_date"
  ON storage_snapshots ("tenantId", "snapshotDate");

CREATE INDEX IF NOT EXISTS "IDX_storage_snapshots_contract_grain"
  ON storage_snapshots ("tenantId", "warehouseId", "customerId", "productId", "snapshotDate");

CREATE UNIQUE INDEX IF NOT EXISTS "UQ_storage_snapshots_grain"
  ON storage_snapshots (
    "tenantId",
    "snapshotDate",
    "warehouseId",
    "customerId",
    "productId"
  );

-- Partner API request audit (persisted, not idempotency cache)
CREATE TABLE IF NOT EXISTS api_request_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenantId" uuid NOT NULL,
  "createdDate" timestamp without time zone NOT NULL DEFAULT now(),
  "updatedDate" timestamp without time zone NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  "createdBy" character varying,
  "updatedBy" character varying,
  "apiKeyId" uuid NOT NULL,
  method character varying(10) NOT NULL,
  path character varying(500) NOT NULL,
  "statusCode" integer NOT NULL,
  "durationMs" integer NOT NULL,
  "requestBody" jsonb,
  "responseBody" jsonb,
  "clientIp" character varying(64),
  "userAgent" character varying(500)
);

CREATE INDEX IF NOT EXISTS "IDX_api_request_logs_tenant_created"
  ON api_request_logs ("tenantId", "createdDate" DESC);

CREATE INDEX IF NOT EXISTS "IDX_api_request_logs_api_key"
  ON api_request_logs ("apiKeyId", "createdDate" DESC);

COMMIT;
