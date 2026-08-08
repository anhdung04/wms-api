# 📐 Core Source API - Architecture Documentation

> **Tech Stack:** NestJS + TypeORM 3 + PostgreSQL + `ape-nestjs-typeorm3-kit`
> **Path alias:** `~/` → `src/`

---

## 📁 Project Structure

```
src/
├── @config/              # Environment & app configuration
│   └── env.ts            # configEnv() - typed env variables
├── @core/                # Core infrastructure
│   ├── context/          # RequestContext (CLS-based per-request storage)
│   ├── helpers/          # Security, validation, memory-cache helpers
│   └── network/          # HTTP client utilities
├── @systems/             # Cross-cutting concerns
│   ├── exceptions/       # BusinessException, HttpExceptionFilter, TypeOrmFilter
│   ├── interceptors/     # Logging, Serializer interceptors
│   ├── middlewares/      # ContextMiddleware, LoggerMiddleware
│   ├── pipe/             # ValidatePipe (class-validator)
│   └── utils/            # PageRequest, PageResponse utilities
├── @types/               # Global TypeScript type declarations
├── assets/               # i18n locale files
├── common/               # Shared business utilities
│   ├── connectors/       # External API connectors
│   ├── constants/        # GLOBAL_PREFIX, KEY_HEADER, KEY_SESSION_CONTEXT
│   ├── enums/            # Business enums (NSMember, etc.)
│   └── helpers/          # Parser, business helpers
├── databases/            # Database connections
│   ├── constants.ts      # PRIMARY_CONNECTION_NAME = 'default'
│   ├── helper/           # initConnection() - TypeORM + transactional setup
│   ├── primary.database.ts  # Primary PostgreSQL connection
│   └── index.ts          # Export all database connections
├── domains/              # ⭐ Domain layer (Entity + Repository)
│   ├── base.repo.ts      # BaseRepository, BaseRepoPostgreSql
│   └── primary/          # Primary database domain
│       ├── primary-base.entity.ts  # PrimaryBaseEntity (id, tenantId, audit fields)
│       ├── primary-base.repo.ts    # PrimaryRepo<Entity>
│       ├── primary-repo.module.ts  # DefRepositoryModule registration
│       ├── member/                 # Member entity + repo (+ roles M2M)
│       ├── member-auth/            # RefreshToken entity + repo
│       ├── role/                   # Role + permissionCodes (jsonb)
│       ├── warehouse/ zone/ aisle/ rack/ level/ location/
│       ├── warehouse-member/
│       ├── product/ uom/ product-packaging/ category/
│       ├── supplier/ customer/ carrier/
│       ├── inventory/ lpn/         # Stock balance + ledger + LPN
│       └── index.ts               # Re-exports all entities & repos
├── modules/              # ⭐ Feature modules
│   ├── config-module.ts  # REFIX_MODULE route prefixes
│   ├── @guards/          # Global guards (ApeSsoAuth)
│   ├── @providers/       # Global providers (strategies)
│   ├── @share/           # ShareModule (Global: Redis, Mail, Upload services)
│   ├── platform/         # Health + Prometheus metrics
│   ├── client/           # Auth, RBAC, topology, catalog, inventory
│   └── index.ts          # Re-exports all modules
├── app.module.ts         # Root module
└── main.ts               # Bootstrap (Swagger, pipes, filters, interceptors)
```

---

## 🔧 `ape-nestjs-typeorm3-kit` API Reference

### Controller Decorators

| Decorator | Thay thế | Mô tả |
|-----------|----------|-------|
| `DefController(prefix)` | `@Controller` + `@ApiTags` | Tự động thêm Swagger ApiTags |
| `DefGet(path, options?)` | `@Get` + `@ApiOperation` | GET endpoint + Swagger summary |
| `DefPost(path, options?)` | `@Post` + `@ApiOperation` | POST endpoint + Swagger summary |
| `DefPut(path, options?)` | `@Put` + `@ApiOperation` | PUT endpoint |
| `DefPatch(path, options?)` | `@Patch` + `@ApiOperation` | PATCH endpoint |
| `DefDelete(path, options?)` | `@Delete` + `@ApiOperation` | DELETE endpoint |

**Method Options:**
```typescript
// DefGet options
interface MethodGetOptions {
  summary?: string;           // Swagger operation summary
  statusCode?: HttpStatus;    // Response status code
  responseType?: Type<unknown> | Function | [Function] | string;
}
// DefPost/Put/Patch/Delete options (extends MethodGetOptions)
interface MethodOptions extends MethodGetOptions {
  bodyType?: Type<unknown> | Function | [Function] | string;
}
```

### Repository Decorators

| Decorator | Mô tả |
|-----------|-------|
| `DefEntityRepository(Entity)` | Đăng ký Repository class cho Entity |
| `InjectRepo(RepoClass)` | Inject repository vào constructor |

### Module Decorators

| Decorator | Mô tả |
|-----------|-------|
| `ChildModule(options)` | Tạo child module với `prefix` cho routing |
| `DefRepositoryModule.forRootAsync()` | Auto-scan và đăng ký tất cả `*.repo.ts` |

### Helpers & Utilities

| API | Mô tả |
|-----|-------|
| `lazyLoadClasses(dir, suffixes)` | Auto-scan classes theo file suffix |
| `configSwaggerDocument(app, doc, path)` | Setup Swagger UI |
| `setupTransactionContext()` | Khởi tạo typeorm-transactional context |
| `RepositoryWrapper<Entity>` | Base TypeORM Repository wrapper |
| `DefTransaction(options?)` | Transaction decorator cho service methods |

---

## 🏗️ Architecture Patterns

### URL Routing Convention

```
/api/{modulePrefix}/{controllerPrefix}/{methodPath}
```

Ví dụ: `ClientModule` (prefix: `client`) + `MemberAuthController` (prefix: `auth`) + `DefGet("me")`:
```
GET /api/client/auth/me
```

### Repository Inheritance Chain

```
TypeORM Repository
  └── RepositoryWrapper<Entity>          (ape-nestjs-typeorm3-kit)
       └── BaseRepository<Entity>        (domains/base.repo.ts)
            └── BaseRepoPostgreSql<Entity>  (domains/base.repo.ts)
                 └── PrimaryRepo<Entity>    (domains/primary/primary-base.repo.ts)
                      └── MemberRepo        (domains/primary/member/member.repo.ts)
```

### Entity Inheritance

```
PrimaryBaseEntity                  (id, tenantId, createdDate, updatedDate, createdBy, updatedBy, version)
  └── MemberEntity                 (@Entity('member'))
  └── MemberAuthProviderEntity     (@Entity('member_auth_provider'))
```

---

## 📝 Step-by-Step: Tạo Module Mới

### Bước 1: Tạo Entity

File: `src/domains/primary/{entity-name}/{entity-name}.entity.ts`

```typescript
import { Entity, Column } from 'typeorm';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PrimaryBaseEntity } from '~/domains/primary/primary-base.entity';

@Entity('product')  // tên bảng trong database
export class ProductEntity extends PrimaryBaseEntity {
  @ApiProperty()
  @Column({ type: 'varchar', length: 255 })
  name: string;

  @ApiPropertyOptional()
  @Column({ type: 'decimal', precision: 18, scale: 2, default: 0 })
  price: number;

  @ApiPropertyOptional()
  @Column({ type: 'varchar', length: 50, default: 'ACTIVE' })
  status: string;
}
```

### Bước 2: Tạo Repository

File: `src/domains/primary/{entity-name}/{entity-name}.repo.ts`

```typescript
import { DefEntityRepository } from 'ape-nestjs-typeorm3-kit';
import { PrimaryRepo } from '../primary-base.repo';
import { ProductEntity } from './product.entity';

@DefEntityRepository(ProductEntity)
export class ProductRepo extends PrimaryRepo<ProductEntity> {
  // Custom query methods nếu cần
}
```

### Bước 3: Export từ domain index

File: `src/domains/primary/index.ts` - Thêm dòng:

```typescript
export * from './product/product.entity';
export * from './product/product.repo';
```

### Bước 4: Tạo DTO

File: `src/modules/client/{feature}/dto/index.ts`

```typescript
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsNumber } from 'class-validator';

export class CreateProductDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  price?: number;
}

export class UpdateProductDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  price?: number;
}
```

### Bước 5: Tạo Service

File: `src/modules/client/{feature}/{feature}.service.ts`

```typescript
import { Injectable } from '@nestjs/common';
import { InjectRepo } from 'ape-nestjs-typeorm3-kit';
import { ProductRepo, ProductEntity } from '~/domains/primary';
import { BusinessException } from '~/@systems/exceptions';
import { CreateProductDto, UpdateProductDto } from './dto';

@Injectable()
export class ProductService {
  constructor(
    @InjectRepo(ProductRepo) private productRepo: ProductRepo,
  ) {}

  async findAll() {
    return this.productRepo.find();
  }

  async findById(id: string) {
    const product = await this.productRepo.findOne({ where: { id } });
    if (!product) {
      throw new BusinessException('product.not_found');
    }
    return product;
  }

  async create(dto: CreateProductDto) {
    return this.productRepo.save(dto);
  }

  async update(id: string, dto: UpdateProductDto) {
    await this.findById(id); // kiểm tra tồn tại
    await this.productRepo.update(id, dto);
    return this.findById(id);
  }

  async remove(id: string) {
    await this.findById(id);
    await this.productRepo.delete(id);
    return { success: true };
  }
}
```

### Bước 6: Tạo Controller

File: `src/modules/client/{feature}/{feature}.controller.ts`

```typescript
import { Body, Param, Query } from '@nestjs/common';
import { UseGuards } from '@nestjs/common';
import { DefController, DefGet, DefPost, DefPut, DefDelete } from 'ape-nestjs-typeorm3-kit';
import { ClientAuthGuard } from '~/modules/client/@guards/client-auth/client-auth.guard';
import { ProductService } from './product.service';
import { CreateProductDto, UpdateProductDto } from './dto';

@UseGuards(ClientAuthGuard)
@DefController('products')
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  @DefGet('', { summary: 'Lấy danh sách sản phẩm' })
  findAll() {
    return this.productService.findAll();
  }

  @DefGet(':id', { summary: 'Lấy chi tiết sản phẩm' })
  findById(@Param('id') id: string) {
    return this.productService.findById(id);
  }

  @DefPost('', { summary: 'Tạo sản phẩm mới', bodyType: CreateProductDto })
  create(@Body() dto: CreateProductDto) {
    return this.productService.create(dto);
  }

  @DefPut(':id', { summary: 'Cập nhật sản phẩm', bodyType: UpdateProductDto })
  update(@Param('id') id: string, @Body() dto: UpdateProductDto) {
    return this.productService.update(id, dto);
  }

  @DefDelete(':id', { summary: 'Xóa sản phẩm' })
  remove(@Param('id') id: string) {
    return this.productService.remove(id);
  }
}
```

### Không cần đăng ký thủ công!

`ClientModule` sử dụng `lazyLoadClasses` để tự động scan tất cả `*.controller.ts` và `*.service.ts`:

```typescript
// src/modules/client/index.ts
const controllers = lazyLoadClasses(__dirname, ['.controller']);
const services = lazyLoadClasses(__dirname, ['.service']);

@ChildModule({
  prefix: REFIX_MODULE.client,
  imports: [PrimaryRepoModule, ClientAuthModule],
  providers: [...services],
  controllers: [...controllers],
})
export class ClientModule implements NestModule { ... }
```

> ⚡ Chỉ cần đặt file đúng trong `src/modules/client/` → tự động được load.

---

## 🔑 Key Conventions

### Naming Conventions

| Type | Pattern | Ví dụ |
|------|---------|-------|
| Entity | `{name}.entity.ts` | `product.entity.ts` |
| Repository | `{name}.repo.ts` | `product.repo.ts` |
| Service | `{name}.service.ts` | `product.service.ts` |
| Controller | `{name}.controller.ts` | `product.controller.ts` |
| DTO | `dto/index.ts` | `dto/index.ts` |
| Enum | `{name}.enum.ts` | `member.enum.ts` |
| Guard | `{name}.guard.ts` | `client-auth.guard.ts` |
| Middleware | `{name}.middleware.ts` | `client.middleware.ts` |

### Import Conventions

```typescript
// Luôn dùng path alias ~/ thay vì relative path cho cross-module imports
import { MemberRepo } from '~/domains/primary';
import { BusinessException } from '~/@systems/exceptions';
import { configEnv } from '~/@config/env';
```

### Module Prefixes (URL routing)

```typescript
// src/modules/config-module.ts
export const REFIX_MODULE = {
  client: 'client',     // /api/client/...
  publics: 'publics',   // /api/publics/...
  share: 'share',       // /api/share/...
};
```

### Tạo Module Mới (top-level)

Nếu cần tạo module mới ngoài `client` (ví dụ: `admin`):

1. Tạo thư mục `src/modules/admin/`
2. Tạo `src/modules/admin/index.ts`:

```typescript
import { MiddlewareConsumer, NestModule } from '@nestjs/common';
import { ChildModule, lazyLoadClasses } from 'ape-nestjs-typeorm3-kit';
import { REFIX_MODULE } from '../config-module';
import { PrimaryRepoModule } from '~/domains/primary/primary-repo.module';

const controllers = lazyLoadClasses(__dirname, ['.controller']);
const services = lazyLoadClasses(__dirname, ['.service']);

@ChildModule({
  prefix: 'admin',  // hoặc thêm vào REFIX_MODULE
  imports: [PrimaryRepoModule],
  providers: [...services],
  controllers: [...controllers],
})
export class AdminModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {}
}
```

3. Export từ `src/modules/index.ts`:
```typescript
export * from './client';
export * from './@share';
export * from './admin';  // thêm dòng này
```

---

## 🗃️ BaseRepository Methods

`BaseRepository` và `BaseRepoPostgreSql` cung cấp các methods tiện ích:

| Method | Mô tả |
|--------|-------|
| `save(entity)` | Lưu entity (auto reload) |
| `saves(entities)` | Lưu nhiều entities (chunk 10000) |
| `findOrCreate(value, options)` | Tìm hoặc tạo mới |
| `findPagination(options, pageRequest)` | Phân trang với TypeORM FindOptions |
| `findPaginationByTenant(options, pageRequest)` | Phân trang tự động filter tenantId |
| `findOneByTenant(options)` | Find one tự động filter tenantId |
| `findByTenant(options)` | Find all tự động filter tenantId |
| `queryPagination(sql, pageRequest)` | Phân trang với raw SQL |
| `pageQueryMaxTotal(sql, pageRequest, maxTotal)` | Phân trang có giới hạn total |
| `queryOne(sql, params)` | Query raw SQL trả về 1 record |
| `queryOneOrFail(sql, params)` | Query raw SQL, throw nếu không có |

---

## 🔒 Transaction Support

```typescript
import { DefTransaction } from 'ape-nestjs-typeorm3-kit';

@Injectable()
export class OrderService {
  @DefTransaction()
  async createOrder(dto: CreateOrderDto) {
    // Tất cả operations trong method này chạy trong 1 transaction
    const order = await this.orderRepo.save(dto);
    await this.orderItemRepo.saves(dto.items);
    return order;
  }
}
```

---

## 📌 Checklist tạo feature mới

```
[ ] 1. Tạo Entity      → src/domains/primary/{name}/{name}.entity.ts
[ ] 2. Tạo Repository   → src/domains/primary/{name}/{name}.repo.ts
[ ] 3. Export domain     → src/domains/primary/index.ts
[ ] 4. Tạo DTO          → src/modules/client/{feature}/dto/index.ts
[ ] 5. Tạo Service      → src/modules/client/{feature}/{feature}.service.ts
[ ] 6. Tạo Controller   → src/modules/client/{feature}/{feature}.controller.ts
[ ] 7. Test Swagger      → http://localhost:3000/swagger
```

---

## 🏭 M3 — Warehouse Topology

Hierarchy: **Warehouse → Zone → Aisle → Rack → Level → Location**

| Concern | Where |
|---------|--------|
| CRUD APIs | `/api/client/warehouses|zones|aisles|racks|levels|locations` |
| Permission | `SETTING_WAREHOUSE.VIEW\|CREATE\|UPDATE` (shared for whole tree) |
| Tenant scope | `tenantId` on every entity via session |
| Warehouse scope | `assertWarehouseAccess` / `applyWarehouseScopeToWhere` — `TENANT_USER` limited by `warehouse_member`; `TENANT_MASTER` bypass |
| Location | Denormalizes `warehouseId` from Level→…→Zone for fast list/scope |
| Assign access | `POST /api/client/warehouses/:id/members` |

Demo: create WH→…→Location as admin; assign a `TENANT_USER` via members; login as that user and confirm other warehouses return business error.

---

## 📦 M4 — Catalog (Master Data)

Tenant-scoped master data for inventory/inbound later. **Not** warehouse-scoped.

| Resource | Route | Permission |
|----------|-------|------------|
| UOM | `/api/client/uoms` | `SETTING_UOM.*` |
| Category | `/api/client/categories` | `SETTING_CATEGORY.*` |
| Product | `/api/client/products` | `SETTING_PRODUCT.*` |
| Packaging | `/api/client/product-packaging` | `SETTING_PRODUCT_PACKAGING.*` |
| Supplier / Customer / Carrier | `/api/client/suppliers\|customers\|carriers` | matching `SETTING_*` |

Rules: unique `sku` / `code` / `abbreviation` **per tenant**; product requires valid `baseUomId`; packaging unique `(productId, uomId)` per tenant.

Demo: UOM → Category → Product → Packaging; create Supplier/Customer for later inbound/outbound FKs. Re-run `yarn seed:admin` so admin role picks new permission codes.

---

## 📦 M5 — Inventory Core

Single source of truth for stock + ledger. All qty changes go through `InventoryService`.

| Resource | Route | Permission |
|----------|-------|------------|
| Inventory | `/api/client/inventory` | `INVENTORY.VIEW\|ADJUST\|MOVE\|HOLD` |
| LPN | `/api/client/lpns` | `SETTING_LPN.*` |

| Method | Behavior |
|--------|----------|
| `POST .../adjust` | ± qty (or create balance); reject if result &lt; 0; ledger `ADJUSTMENT` |
| `POST .../move` | debit source / credit target; ledger `MOVEMENT` (from/to) |
| `POST .../hold\|release` | status only (`GOOD` ↔ `QA_HOLD`/`DAMAGED`); ledger `HOLD`/`RELEASE` |

Warehouse-scoped via `assertWarehouseAccess`. Status: `GOOD` \| `QA_HOLD` \| `DAMAGED`.

---

## 📦 M6 — Inbound

Happy path: ASN → receive to staging LPN → putaway to storage. Stock only via `InventoryService`.

| Resource | Route | Permission |
|----------|-------|------------|
| Inbound | `/api/client/inbound` | `INBOUND.VIEW\|CREATE\|RECEIVE\|PUTAWAY\|CANCEL` |

Status: `PLANNED` → `RECEIVING` → `RECEIVED` → `PUTAWAY` → `COMPLETED` (+ `CANCELLED` only from PLANNED/RECEIVING with zero received qty).

| Step | API | Inventory |
|------|-----|-----------|
| Create | `POST /inbound` | — |
| Start | `POST /inbound/:id/start-receiving` | — |
| Receive line | `POST /inbound/:id/receive-line` | `adjust(+)` at STAGING + LPN + PutawayTask `PENDING` |
| Putaway | `POST /inbound/:id/putaway` | `move` STAGING→STORAGE; LPN `STORED` |
| Complete | auto when no pending tasks / `POST .../complete` | — |

Events (stub): `inbound.received`, `lpn.stored` via `@nestjs/event-emitter`.

Demo: need STAGING + STORAGE locations in WH; create inbound with lines → start → receive-line → putaway. Re-seed admin for `INBOUND.*` permissions.

---

## 📦 M7 — Outbound

Happy path: order → allocate FIFO → pick to staging → pack → ship (deduct). Stock via `InventoryService` only.

| Resource | Route | Permission |
|----------|-------|------------|
| Outbound | `/api/client/outbound` | `OUTBOUND.VIEW\|CREATE\|ALLOCATE\|PICK\|PACK\|SHIP\|CANCEL` |

Status: `PENDING` → `ALLOCATED` → `PICKED` → `PACKED` → `SHIPPED` → `COMPLETED` (+ `CANCELLED` from PENDING/ALLOCATED).

| Step | API | Inventory |
|------|-----|-----------|
| Create | `POST /outbound` | — |
| Allocate | `POST /outbound/:id/allocate` | Soft-reserve GOOD **STORAGE** FIFO; no oversell |
| Deallocate | `POST /outbound/:id/deallocate` | Release reservations → PENDING |
| Pick | `POST /outbound/:id/pick` | `move` STORAGE→STAGING |
| Pack | `POST /outbound/:id/pack` | Status only (minimal pack record) |
| Ship | `POST /outbound/:id/ship` | `adjust(-)` at staging; only when `PACKED` |

Events (stub): `picking.completed`, `outbound.shipped`.

Tables: `outbounds`, `outbound_items`, `inventory_allocations`, `pick_tasks`, `packs`.

---

## 💰 M8 — Billing

Happy path: contract (customer + warehouse + rates) → usage events → invoice by period → payment.

| Resource | Route | Permission |
|----------|-------|------------|
| Contracts | `/api/client/billing/contracts` | `BILLING.VIEW\|CONTRACT_MANAGE` |
| Events | `/api/client/billing/events` | `BILLING.VIEW` |
| Invoices | `/api/client/billing/invoices` | `BILLING.VIEW\|INVOICE` |
| Payments | `/api/client/billing/payments` | `BILLING.PAYMENT` |
| Snapshot | `POST /api/client/billing/snapshots/run` | `BILLING.CONTRACT_MANAGE` |

| Step | API / Job | Notes |
|------|-----------|-------|
| Create contract | `POST /billing/contracts` | One ACTIVE per customer+warehouse; rates: storage + handling |
| Storage snapshot | Cron `0 5 0 * * *` (`modules/schedule`) or manual run | GOOD qty in WH × `storageRatePerUnit` |
| Handling events | Listen `inbound.received` / `outbound.shipped` | Inbound: sole ACTIVE contract for WH; outbound: by customer+WH |
| Generate invoice | `POST /billing/invoices/generate` | Sum uninvoiced events in period → `ISSUED` |
| Record payment | `POST /billing/payments` | If paid ≥ total → `PAID` |

MVP limits: no full pricing engine; inventory has no `customerId` so storage bills the contract’s warehouse as dedicated.

Tables: `contracts`, `billing_events`, `invoices`, `payments`.

---

## 📊 M9 — Reporting & Dashboard

Read-only soft CQRS: aggregate queries only (no writes, no N+1 loops).

| Resource | Route | Permission |
|----------|-------|------------|
| Dashboard | `GET /api/client/dashboard/overview` | `DASHBOARD.VIEW` |
| Inventory by product | `GET /api/client/reporting/inventory-by-product` | `REPORTING.VIEW` |
| Inventory by location | `GET /api/client/reporting/inventory-by-location` | `REPORTING.VIEW` |
| Billing by customer | `GET /api/client/reporting/billing-by-customer` | `REPORTING.VIEW` |

| Endpoint | Data |
|----------|------|
| Dashboard overview | Open inbound (PLANNED→PUTAWAY), open outbound (PENDING→PACKED), stock Σ qty by warehouse |
| Inventory by product | `SUM(quantity)` group by product (+ warehouse) |
| Inventory by location | `SUM(quantity)` group by location |
| Billing by customer | `SUM(amount)` + uninvoiced from `billing_events` (optional period) |

All queries respect tenant + warehouse scope. Re-seed admin for `DASHBOARD.VIEW` / `REPORTING.VIEW`.

---

## 🔌 M10 — Partner API & Webhook

External channel: `X-Api-Key` + scopes; outbound webhooks on receive/ship.

| Surface | Route | Auth |
|---------|-------|------|
| Partner API | `/api/v1/*` | `X-Api-Key` + scopes |
| Partner Swagger | `/api/v1/docs` | api-key security scheme |
| Admin API keys | `/api/client/api-key` | JWT + `API_KEY.VIEW\|MANAGE` |
| Admin webhooks | `/api/client/webhook` | JWT + `WEBHOOK.VIEW\|MANAGE` |

**Partner endpoints**

| Method | Path | Scope |
|--------|------|-------|
| GET | `/api/v1/context` | any valid key |
| POST | `/api/v1/inbound` | `inbound:write` |
| GET | `/api/v1/inbound/:id` | `inbound:read` |
| POST | `/api/v1/outbound` | `outbound:write` |
| GET | `/api/v1/outbound/:id` | `outbound:read` |
| GET | `/api/v1/inventory` | `inventory:read` |

Missing scope → **403**. Rate limit ~100 req/min per key prefix → **429**.

**Webhook:** register URL + events (`inbound.received`, `outbound.shipped`). On event → insert `webhook_deliveries` → axios POST (HMAC `X-Wms-Signature` if secret set). Inspect deliveries via `GET /api/client/webhook/deliveries`.

Tables: `api_keys`, `webhook_endpoints`, `webhook_deliveries`. Re-seed admin for `API_KEY.*` / `WEBHOOK.*`.
