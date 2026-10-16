# WMS Backend (API) Rules & Guardrails

## 1. Backend Stack & Runtime

- **Runtime & Framework**: Node.js (22+) / TypeScript (Strict), NestJS 11.
- **ORM & Database**: TypeORM 3, PostgreSQL 16 (DataSource in `src/databases/primary.database.ts`).
- **Core Abstraction Kit**: `ape-nestjs-typeorm3-kit` (Authoritative custom toolkit).
- **Asynchronous & Caching**: Redis 7.x, BullMQ (Queue processing), `@nestjs/event-emitter`.
- **Package Manager**: **Yarn** (`yarn.lock`). AI **MUST NOT** run `bun` or `npm` in `wms_api`.

---

## 2. Mandatory Core Kit (`ape-nestjs-typeorm3-kit`)

AI **MUST** strictly adhere to `ape-nestjs-typeorm3-kit` conventions and **MUST NOT** use native NestJS generic patterns:

```typescript
// 1. Controller: MUST use DefController and DefGet/Post/Put/Patch/Delete
import { DefController, DefGet, DefPost, DefPut, DefDelete } from 'ape-nestjs-typeorm3-kit';

@UseGuards(ClientAuthGuard)
@DefController('products')
export class ProductController {
  @DefGet('', { summary: 'List products' })
  findAll() {}

  @DefPost('', { summary: 'Create product', bodyType: CreateProductDto })
  create(@Body() dto: CreateProductDto) {}
}

// 2. Repository: MUST use DefEntityRepository and extend PrimaryRepo
import { DefEntityRepository } from 'ape-nestjs-typeorm3-kit';
import { PrimaryRepo } from '~/domains/primary/primary-base.repo';

@DefEntityRepository(ProductEntity)
export class ProductRepo extends PrimaryRepo<ProductEntity> {}

// 3. Service Injection: MUST use @InjectRepo
import { InjectRepo } from 'ape-nestjs-typeorm3-kit';

@Injectable()
export class ProductService {
  constructor(@InjectRepo(ProductRepo) private productRepo: ProductRepo) {}
}

// 4. Module Definition: MUST use ChildModule & lazyLoadClasses
import { ChildModule, lazyLoadClasses } from 'ape-nestjs-typeorm3-kit';
const controllers = lazyLoadClasses(__dirname, ['.controller']);
const services = lazyLoadClasses(__dirname, ['.service']);

@ChildModule({
  prefix: REFIX_MODULE.client,
  imports: [PrimaryRepoModule],
  providers: [...services],
  controllers: [...controllers],
})
export class ClientModule implements NestModule {}
```

- AI **MUST NOT** use native NestJS `@Controller()`, `@Get()`, `@Post()`.
- AI **MUST NOT** use `@InjectRepository(Entity)` or `getRepository()`.
- AI **MUST NOT** manually register controllers/providers inside `ClientModule`; `lazyLoadClasses` handles discovery automatically.

---

## 3. Directory & Module Structure

```text
src/
├── @config/              # Typed environment variables (env.ts)
├── @core/                # RequestContext (AsyncLocalStorage CLS), Network helpers
├── @systems/             # Interceptors, ValidatePipe, Middlewares, BusinessException
├── assets/               # i18n locale JSON files (vi, en)
├── common/               # Constants (GLOBAL_PREFIX), Enums (NS*), Helpers
├── databases/            # Primary PostgreSQL DataSource & initConnection
├── domains/primary/      # 38 Domain Entities & Repositories (PrimaryBaseEntity)
├── migrations/           # SQL schema constraints & migrations
├── modules/
│   ├── @guards/          # Global guards (ClientAuthGuard, ApiKeyGuard, ApeSsoAuthGuard)
│   ├── @share/           # Shared services (Redis, Mail, Upload, Idempotency)
│   ├── client/           # Client APIs (/api/client/*) - 22 feature subdirectories
│   ├── outbox/           # OutboxModule (OutboxService)
│   ├── partner/          # Partner APIs (/api/v1/*)
│   ├── platform/         # Healthcheck (/health) & Metrics (/metrics)
│   ├── queue/            # BullMQ worker processors (webhook-delivery)
│   └── schedule/         # Cron jobs (outbox-publisher, storage-snapshot)
├── app.module.ts         # Root module
└── main.ts               # Application bootstrap
```

- **Cross-module imports**: AI **MUST** use path alias `~/` mapping to `src/` (e.g., `import { MemberRepo } from '~/domains/primary'`).

---

## 4. Entity & Repository Rules

1. **Entity Definition**:
   - Every domain entity **MUST** extend `PrimaryBaseEntity` located in `src/domains/primary/primary-base.entity.ts`.
   - `PrimaryBaseEntity` provides: `id` (UUID), `tenantId` (UUID), `createdDate`, `updatedDate`, `createdBy`, `updatedBy`, `version` (optimistic lock).
   - Every entity **MUST** be decorated with `@Entity('table_name')` and exported from `src/domains/primary/index.ts`.
2. **Repository Abstraction**:
   - Every custom repository **MUST** extend `PrimaryRepo<Entity>` from `src/domains/primary/primary-base.repo.ts`.
   - Repositories provide built-in tenant filtering: `findByTenant()`, `findOneByTenant()`, `findPaginationByTenant()`.
   - Repositories **MUST** be decorated with `@DefEntityRepository(Entity)` and exported from `src/domains/primary/index.ts`.

---

## 5. DTO, Validation & Error Handling

1. **DTOs**:
   - AI **MUST** define DTOs using classes (never interfaces) decorated with `class-validator` rules (`@IsNotEmpty`, `@IsString`, `@IsNumber`, `@IsOptional`, `@IsUUID`).
   - Update DTOs **MUST** extend `PartialType(CreateXxxDto)` from `@nestjs/swagger`.
   - AI **MUST** decorate DTO fields with `@ApiProperty()` or `@ApiPropertyOptional()`.
2. **Error Handling**:
   - AI **MUST** throw `BusinessException` (from `~/@systems/exceptions`) for domain errors or NestJS HTTP exceptions (`NotFoundException`, `BadRequestException`, `ForbiddenException`).
   - AI **MUST NOT** throw generic unhandled `new Error()` or suppress errors in empty catch blocks.

---

## 6. Tenant & Warehouse Scoping Invariants

1. **Tenant Isolation**:
   - Every business entity query and mutation **MUST** include `tenantId` obtained from `clientSessionContext.tenantId` or `RequestContext.getTenantId()`.
   - AI **MUST NOT** perform cross-tenant data access.
2. **Warehouse Scoping**:
   - Every warehouse-specific operation (Inventory, Inbound, Outbound, Wave, Location) **MUST** validate warehouse access using `assertWarehouseAccess(warehouseId)`.
   - `TENANT_MASTER` role bypasses warehouse restrictions; `TENANT_USER` is strictly restricted to warehouses assigned in `warehouse_member`.

---

## 7. Inventory & Ledger Mutation Rules

This is a **critical business invariant** of the WMS:

1. **Mandatory InventoryService Boundary**:
   - AI **MUST NOT** modify stock quantities directly via `inventoryRepo.save()`, `inventoryRepo.update()`, or raw SQL.
   - All inventory adjustments, transfers, status holds, and releases **MUST** pass exclusively through `InventoryService` methods:
     - `adjust()`: Adjust quantity up/down, creating balance if needed.
     - `move()`: Transfer quantity from source location/LPN to target location/LPN.
     - `hold()`: Move stock from `GOOD` to `QA_HOLD` or `DAMAGED`.
     - `release()`: Move stock from `QA_HOLD` back to `GOOD`.
2. **Inventory Balance Grain**:
   - The unique inventory balance grain is defined as:
     `(tenantId, warehouseId, productId, locationId, inventoryStatus, batchNumber, expiryDate, lpnId, containerId)`
3. **Mandatory Ledger Tracking**:
   - Every inventory quantity mutation **MUST** record an audit row in `inventory_transactions` (`InventoryTransactionEntity`) with signed delta quantity, before/after quantities, and reference type/ID.

---

## 8. Transaction & Concurrency Invariants

1. **Declarative Transactions**:
   - Operations modifying multiple tables or mutating inventory **MUST** be decorated with `@Transactional()` or `@DefTransaction()`.
2. **Pessimistic Locking**:
   - AI **MUST** use pessimistic write locks (`lock: { mode: "pessimistic_write" }`) when:
     - Updating inventory balance rows (`InventoryService.lockRow` and `findBalance(grain, lock = true)`).
     - Selecting candidate stock during order allocation (`OutboundService.allocate`).
     - Executing pick tasks and deducting container stock on ship (`OutboundService.pick`, `ship`).
   - AI **MUST NOT** remove pessimistic locking to simplify code.

---

## 9. Transactional Outbox & Webhook Delivery

1. **Transactional Event Write**:
   - Critical business events (`inbound.received`, `inbound.checked`, `outbound.shipped`, `picking.completed`, `wave.released`, `handover.container_scanned`) **MUST** be written to `outbox_messages` via `OutboxService.enqueue()` within the same database transaction as the business change.
2. **Asynchronous Dispatch**:
   - AI **MUST NOT** make synchronous external HTTP webhook calls inside user request paths or database transactions.
   - Outbox publisher cron (`src/modules/schedule/outbox-publisher.job.ts`) scans unpublished messages every 5 seconds and dispatches them to BullMQ (`webhook-delivery` queue) with retry and exponential backoff.

---

## 10. API Channels & Authentication

The backend exposes two distinct API channels:

| Channel | Prefix | Authentication | Scope & Access Control |
|---|---|---|---|
| **Client API** | `/api/client/*` | `@UseGuards(ClientAuthGuard)` (JWT Bearer) | User session, Tenant scope, `warehouse_member` scope, RBAC permission codes (`SETTING_*`, `INVENTORY.*`, `INBOUND.*`, `OUTBOUND.*`). |
| **Partner API** | `/api/v1/*` | `@UseGuards(ApiKeyGuard)` (Header `X-Api-Key`) | API Key record, scoped permissions (`inbound:read/write`, `outbound:read/write`, `inventory:read`), Rate limit: 100 req/min. |

- AI **MUST NOT** mix authentication guards between Client and Partner channels.

---

## 11. Backend Knowledge Routing & Source Inspection

Before implementing any backend task, AI **MUST** identify the affected domain, load the relevant documentation, and inspect the required source files:

| Domain | Relevant Documentation | Source Inspection Checklist |
|---|---|---|
| **Warehouse Topology** | [`docs/business/warehouse/README.md`](file:///Users/anhdung/Desktop/WMS/docs/business/warehouse/README.md)<br>[`docs/architecture/database.md`](file:///Users/anhdung/Desktop/WMS/docs/architecture/database.md)<br>[`docs/analysis/domain-map.md`](file:///Users/anhdung/Desktop/WMS/docs/analysis/domain-map.md) | `src/modules/client/warehouse/`<br>`src/modules/client/zone/`, `location/`<br>`src/modules/client/warehouse-member/`<br>`src/domains/primary/warehouse.entity.ts` |
| **Catalog Master Data** | [`docs/business/catalog/README.md`](file:///Users/anhdung/Desktop/WMS/docs/business/catalog/README.md)<br>[`docs/architecture/database.md`](file:///Users/anhdung/Desktop/WMS/docs/architecture/database.md)<br>[`docs/analysis/domain-map.md`](file:///Users/anhdung/Desktop/WMS/docs/analysis/domain-map.md) | `src/modules/client/product/`<br>`src/modules/client/uom/`, `product-packaging/`<br>`src/modules/client/category/`, `supplier/`, `customer/`<br>`src/domains/primary/product.entity.ts` |
| **Inventory Core** | [`docs/business/inventory/README.md`](file:///Users/anhdung/Desktop/WMS/docs/business/inventory/README.md)<br>[`docs/architecture/database.md`](file:///Users/anhdung/Desktop/WMS/docs/architecture/database.md)<br>[`docs/analysis/dependency-map.md`](file:///Users/anhdung/Desktop/WMS/docs/analysis/dependency-map.md) | `src/modules/client/inventory/inventory.service.ts`<br>`src/domains/primary/inventory.entity.ts`<br>`src/domains/primary/inventory-transaction.entity.ts`<br>`src/domains/primary/inventory.repo.ts` |
| **Inbound Logistics** | [`docs/business/inbound/README.md`](file:///Users/anhdung/Desktop/WMS/docs/business/inbound/README.md)<br>[`docs/business/inventory/README.md`](file:///Users/anhdung/Desktop/WMS/docs/business/inventory/README.md)<br>[`docs/architecture/database.md`](file:///Users/anhdung/Desktop/WMS/docs/architecture/database.md) | `src/modules/client/inbound/`<br>`src/domains/primary/inbound-receipt.entity.ts`<br>`src/domains/primary/inbound-receipt-item.entity.ts`<br>`src/modules/client/inventory/inventory.service.ts` |
| **Outbound Logistics** | [`docs/business/outbound/README.md`](file:///Users/anhdung/Desktop/WMS/docs/business/outbound/README.md)<br>[`docs/business/inventory/README.md`](file:///Users/anhdung/Desktop/WMS/docs/business/inventory/README.md)<br>[`docs/analysis/api-map.md`](file:///Users/anhdung/Desktop/WMS/docs/analysis/api-map.md) | `src/modules/client/outbound/`<br>`src/modules/client/wave/`, `handover/`<br>`src/domains/primary/outbound-order.entity.ts`<br>`src/domains/primary/inventory-allocation.entity.ts`<br>`src/modules/client/inventory/inventory.service.ts` |
| **Billing & 3PL** | [`docs/business/billing/README.md`](file:///Users/anhdung/Desktop/WMS/docs/business/billing/README.md)<br>[`docs/architecture/database.md`](file:///Users/anhdung/Desktop/WMS/docs/architecture/database.md) | `src/modules/client/billing/`<br>`src/modules/schedule/storage-snapshot.job.ts`<br>`src/domains/primary/storage-rate.entity.ts`<br>`src/domains/primary/billing-snapshot.entity.ts` |
| **Integration & Partner** | [`docs/business/integration/README.md`](file:///Users/anhdung/Desktop/WMS/docs/business/integration/README.md)<br>[`docs/architecture/backend.md`](file:///Users/anhdung/Desktop/WMS/docs/architecture/backend.md)<br>[`docs/analysis/api-map.md`](file:///Users/anhdung/Desktop/WMS/docs/analysis/api-map.md) | `src/modules/partner/`<br>`src/modules/client/api-key/`, `webhook/`<br>`src/modules/outbox/`, `src/modules/queue/`<br>`src/domains/primary/outbox-message.entity.ts` |

---

## 12. Testing & Verification

- **Unit Testing**: Services **MUST** have corresponding unit tests in `src/modules/{module}/{feature}/{feature}.service.spec.ts` using `@nestjs/testing` utilities and mocked repositories.
- **E2E Testing**: Located in `test/` (e.g., `health.e2e-spec.ts`, `inbound-outbound.e2e-spec.ts`).
- **Validation Command**: Run `yarn lint:check` and `yarn test` to verify changes.

---

## 13. Stale Documentation & Discrepancy Handling

If AI discovers a discrepancy between documentation in `docs/` and the actual TypeScript backend code:
1. **Source Code is King**: Always follow the existing implementation in `wms_api/src/`.
2. **Do Not Mutate Code to Match Docs**: Do not alter working backend logic just to match stale docs.
3. **Report Discrepancy**: Explicitly output the discrepancy finding using the standard format:
   ```text
   Documentation discrepancy detected:
   Document: docs/...
   Document says: ...
   Source currently implements: ...
   Decision: Source is treated as current source of truth.
   ```
4. **Update Documentation**: When business logic, endpoints, or entities are modified, update the corresponding markdown files in `docs/` before completing the task.

