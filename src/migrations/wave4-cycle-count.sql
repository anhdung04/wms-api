-- Wave 4: cycle count sessions (PostgreSQL 15+)
-- Run after wave2-reliability-constraints.sql on each environment.

BEGIN;

CREATE TABLE IF NOT EXISTS cycle_count_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenantId" uuid NOT NULL,
  "createdDate" timestamp without time zone NOT NULL DEFAULT now(),
  "updatedDate" timestamp without time zone NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  "createdBy" character varying,
  "updatedBy" character varying,
  "warehouseId" uuid NOT NULL,
  code character varying(50) NOT NULL,
  name character varying(255) NOT NULL,
  status character varying NOT NULL DEFAULT 'DRAFT',
  "startedAt" timestamptz,
  "completedAt" timestamptz,
  notes text
);

CREATE INDEX IF NOT EXISTS "IDX_cycle_count_sessions_tenant"
  ON cycle_count_sessions ("tenantId");

CREATE INDEX IF NOT EXISTS "IDX_cycle_count_sessions_warehouse"
  ON cycle_count_sessions ("warehouseId");

CREATE UNIQUE INDEX IF NOT EXISTS "UQ_cycle_count_sessions_tenant_code"
  ON cycle_count_sessions ("tenantId", code);

CREATE TABLE IF NOT EXISTS cycle_count_details (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenantId" uuid NOT NULL,
  "createdDate" timestamp without time zone NOT NULL DEFAULT now(),
  "updatedDate" timestamp without time zone NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  "createdBy" character varying,
  "updatedBy" character varying,
  "sessionId" uuid NOT NULL,
  "inventoryId" uuid,
  "locationId" uuid NOT NULL,
  "productId" uuid NOT NULL,
  "lpnId" uuid,
  "batchNumber" character varying(100),
  "expiryDate" date,
  "systemQuantity" integer NOT NULL DEFAULT 0,
  "countedQuantity" integer NOT NULL DEFAULT 0,
  "varianceQuantity" integer,
  status character varying NOT NULL DEFAULT 'PENDING',
  "countedAt" timestamptz,
  notes text
);

CREATE INDEX IF NOT EXISTS "IDX_cycle_count_details_tenant"
  ON cycle_count_details ("tenantId");

CREATE INDEX IF NOT EXISTS "IDX_cycle_count_details_session"
  ON cycle_count_details ("sessionId");

CREATE INDEX IF NOT EXISTS "IDX_cycle_count_details_inventory"
  ON cycle_count_details ("inventoryId")
  WHERE "inventoryId" IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "UQ_cycle_count_details_session_grain"
  ON cycle_count_details (
    "tenantId",
    "sessionId",
    "locationId",
    "productId",
    COALESCE("lpnId", '00000000-0000-0000-0000-000000000000'::uuid),
    COALESCE("batchNumber", '')
  );

-- Seed CYCLE_COUNT numbering config for all tenants that have members/roles if missing
INSERT INTO numbering_configs (
  id, "tenantId", "createdDate", "updatedDate", version, "entityType", name, prefix, "padLength", "currentValue", "isActive"
)
SELECT
  gen_random_uuid(),
  t."tenantId",
  now(),
  now(),
  1,
  'CYCLE_COUNT',
  'Cycle Count',
  'CC-',
  4,
  0,
  true
FROM (
  SELECT DISTINCT "tenantId" FROM members WHERE "tenantId" IS NOT NULL
  UNION
  SELECT DISTINCT "tenantId" FROM roles WHERE "tenantId" IS NOT NULL
) t
WHERE NOT EXISTS (
  SELECT 1 FROM numbering_configs nc
  WHERE nc."tenantId" = t."tenantId" AND nc."entityType" = 'CYCLE_COUNT'
);

COMMIT;
