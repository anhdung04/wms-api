# 🚀 Core Source API — Tài liệu tổng hợp Base Source

> NestJS + TypeORM | PostgreSQL | Redis | AWS S3 | APE SSO | Telegram Bot Alert

---

## 📋 Mục lục

- [🚀 Core Source API — Tài liệu tổng hợp Base Source](#-core-source-api--tài-liệu-tổng-hợp-base-source)
  - [📋 Mục lục](#-mục-lục)
  - [1. Tổng quan kiến trúc](#1-tổng-quan-kiến-trúc)
  - [2. Cấu trúc thư mục](#2-cấu-trúc-thư-mục)
  - [3. Cài đặt \& Cấu hình môi trường](#3-cài-đặt--cấu-hình-môi-trường)
  - [4. Global Services (ShareModule)](#4-global-services-sharemodule)
    - [4.1 RedisService](#41-redisservice)
    - [4.2 MailService](#42-mailservice)
    - [4.3 UploadFileService](#43-uploadfileservice)
  - [5. Connectors](#5-connectors)
    - [5.1 optionalApiConnector](#51-optionalapiconnector)
    - [5.2 geoApiConnector](#52-geoapiconnector)
    - [5.3 graphqlApiConnector](#53-graphqlapiconnector)
    - [5.4 bugLogConnector \& createBotLog](#54-buglogconnector--createbotlog)
  - [6. Guard / Auth (APE SSO)](#6-guard--auth-ape-sso)
  - [7. System Infrastructure](#7-system-infrastructure)
    - [7.1 LoggingInterceptor (Telegram Performance Alert)](#71-logginginterceptor-telegram-performance-alert)
    - [7.2 HttpExceptionFilter](#72-httpexceptionfilter)
    - [7.3 Middlewares](#73-middlewares)
  - [8. Common Helpers](#8-common-helpers)
  - [9. Common Constants](#9-common-constants)
  - [10. Hướng dẫn tạo Module mới](#10-hướng-dẫn-tạo-module-mới)
    - [Bước 1: Tạo file module](#bước-1-tạo-file-module)
    - [Bước 2: Tạo service (inject GlobalService trực tiếp)](#bước-2-tạo-service-inject-globalservice-trực-tiếp)
    - [Bước 3: Tạo controller](#bước-3-tạo-controller)
  - [📌 Tóm tắt nhanh](#-tóm-tắt-nhanh)

---

## 1. Tổng quan kiến trúc

```
Core Source API là một NestJS base template được cấu hình sẵn các tính năng dùng chung.
Khi build một service mới, bạn chỉ cần clone repo này và bổ sung business logic vào src/modules/.
```

**Tech stack mặc định:**

| Lớp | Công nghệ |
|-----|-----------|
| Framework | NestJS |
| ORM | TypeORM (`ape-nestjs-typeorm3-kit`) |
| Database | PostgreSQL |
| Cache | Redis (keyv) + Memory fallback tự động |
| File Storage | AWS S3 |
| Email | Nodemailer (SMTP/SES) |
| Auth | APE SSO (OAuth2 via Passport) |
| HTTP Client | Axios (custom wrapper `createHttpClient`) |
| i18n | nestjs-i18n |
| API Docs | Swagger |

---

## 2. Cấu trúc thư mục

```
src/
├── @config/
│   └── env.ts                  # Đọc toàn bộ biến môi trường, dùng configEnv()
│
├── @core/
│   ├── network/                # createHttpClient — factory tạo HTTP client (Axios wrapper)
│   ├── context/                # NestJS execution context helpers
│   └── helpers/
│
├── @systems/
│   ├── exceptions/             # HttpExceptionFilter, TypeOrmFilter, BusinessException, ValidateException
│   ├── interceptors/           # LoggingInterceptor (Performance Alert → Telegram), SerializerInterceptor
│   ├── middlewares/            # context.middleware, logger.middleware
│   ├── pipe/                   # ValidatePipe (custom validator)
│   └── utils/
│
├── @types/                     # Global type declarations
│
├── common/
│   ├── connectors/             # ⭐ TẤT CẢ HTTP connectors (api, geo, bugLog, graphql)
│   │   ├── api.connector.ts
│   │   └── index.ts
│   ├── constants/              # CACHE_TTL, GLOBAL_PREFIX, regex patterns, key headers...
│   ├── enums/                  # Shared enums (member.enum...)
│   └── helpers/                # Utility helpers (parser, validate, number, file, generate-code)
│
├── databases/                  # TypeORM DB connection modules (primary)
├── domains/                    # Entity & Repository definitions
│
├── modules/
│   ├── @guards/
│   │   └── ape-sso-auth/       # APE SSO OAuth2 Guard + Strategy
│   ├── @providers/             # Passport strategies (ape.strategy)
│   ├── @share/                 # ⭐ Global ShareModule: Redis, Mail, UploadFile services
│   │   ├── controller/         # redis.controller, upload-file.controller
│   │   └── services/           # redis.service, mail.service, upload-file.service
│   └── client/                 # Module template cho các feature (auth, user...)
│
├── app.module.ts
└── main.ts                     # Bootstrap: Swagger, GlobalPipes, Filters, Interceptors
```

---

## 3. Cài đặt & Cấu hình môi trường

```bash
# Cài dependencies
yarn install

# Chạy dev
yarn dev
```

**File `.env` cần thiết** (xem `.env.example` để biết đầy đủ):

```env
# App
PORT=3000
TZ=Asia/Ho_Chi_Minh
ENVIRONMENT=LOCAL           # LOCAL | DEV | STAGING | PRODUCTION
PROJECT_NAME=my-service
SOURCE_CODE=ape_my_service

# Database (PostgreSQL)
DB_PRIMARY_HOST=localhost
DB_PRIMARY_PORT=5432
DB_PRIMARY_USERNAME=postgres
DB_PRIMARY_PASSWORD=password
DB_PRIMARY_DATABASE=mydb
DB_PRIMARY_SYNCHRONIZE=true

# Redis (để trống = dùng memory cache thuần)
REDIS_URL=redis://localhost:6379

# AWS S3
AWS_S3_ACCESS_KEY_ID=...
AWS_S3_SECRET_ACCESS_KEY=...
AWS_S3_BUCKET_NAME=my-bucket
LINK_UPLOAD_S3=uploads/my-service

# Email (SMTP/SES)
SES_HOST=smtp.example.com
SES_PORT=587
SES_USER=user@example.com
SES_PASS=secret
SES_FROM=no-reply@example.com

# APE SSO (OAuth2)
APE_SSO_URL=https://sso.ape.vn
APE_CLIENT_ID=my_client
APE_CLIENT_SECRET=my_secret
APE_CALLBACK_URL=https://my-service.ape.vn/api/auth/callback

# Telegram Bot (Performance Alert & Error Log)
TELEGRAM_BOT_TOKEN=123456:ABC...
TELEGRAM_GROUP_ID=-1001234567890
LOG_URL=https://log-endpoint.ape.vn/logs

# Performance Thresholds (cho LoggingInterceptor)
PERF_THRESHOLD_DURATION=1000    # ms — cảnh báo nếu request > 1s
PERF_THRESHOLD_MEMORY=10        # MB — cảnh báo nếu tăng RAM > 10MB
PERF_THRESHOLD_CPU=100          # ms — cảnh báo nếu CPU time > 100ms

# Swagger
SWAGGER_TITLE=My Service API
SWAGGER_DESCRIPTION=API documentation
SWAGGER_VERSION=1.0
```

---

## 4. Global Services (ShareModule)

`ShareModule` được đánh dấu `@Global()` — mọi service trong module khác đều **inject trực tiếp mà không cần import**.

> **Không cần thêm ShareModule vào imports của feature module** — nó đã được register global từ `AppModule`.

---

### 4.1 RedisService

**File:** `src/modules/@share/services/redis.service.ts`

**Tính năng:**
- Tự động fallback về **In-Memory cache** nếu Redis mất kết nối
- Timeout 1500ms mỗi lệnh Redis (chống treo)
- Tự động reconnect và restore Redis khi kết nối trở lại

**Cách dùng:**

```typescript
import { Injectable } from '@nestjs/common';
import { RedisService } from '~/modules/@share/services/redis.service'; // hoặc inject qua DI

@Injectable()
export class YourService {
  constructor(private readonly redisService: RedisService) {}

  async example() {
    // ─── SET key (lưu 5 phút) ───────────────────────────────────────────
    await this.redisService.set('user:123', { name: 'Ape' }, 300);

    // ─── GET key ────────────────────────────────────────────────────────
    const user = await this.redisService.get('user:123');
    // Trả về null nếu không tồn tại

    // ─── DELETE key ─────────────────────────────────────────────────────
    await this.redisService.del('user:123');

    // ─── WRAP (cache-aside pattern) ─────────────────────────────────────
    // Tự động lấy cache nếu có, nếu miss thì gọi fetcher và tự cache lại
    const cities = await this.redisService.wrap(
      'cities:all',
      () => this.cityRepo.find(),   // fetcher
      600                            // TTL 10 phút
    );

    // ─── Kiểm tra trạng thái Redis ──────────────────────────────────────
    const health = this.redisService.getHealth();
    // { isRedisHealthy: true, hasRedisUrlConfigured: true, isUsingMemoryFallback: false }
  }
}
```

**API Summary:**

| Method | Signature | Mô tả |
|--------|-----------|-------|
| `get` | `get(key: string): Promise<any \| null>` | Lấy value theo key |
| `set` | `set(key, value, ttlSeconds?): Promise<boolean>` | Lưu key-value với TTL (giây) |
| `del` | `del(key: string): Promise<boolean>` | Xóa key |
| `wrap` | `wrap(key, fetcher, ttlSeconds?): Promise<T>` | Cache-aside: lấy hoặc tự fetch & cache |
| `getHealth` | `getHealth()` | Trạng thái Redis/Memory hiện tại |
| `getKeyvClient` | `getKeyvClient(): Keyv \| null` | Truy cập Keyv instance thô (advanced) |

**Built-in Endpoints (tự động có sẵn):**
```
GET  /api/publics/share/redis/health  — Kiểm tra Redis health
GET  /api/publics/share/redis/key?k=KEY_NAME — Lấy giá trị key
```

---

### 4.2 MailService

**File:** `src/modules/@share/services/mail.service.ts`

**Tính năng:**
- Gửi email qua SMTP (Nodemailer)
- Hai chế độ: **fire-and-wait** (`sendMail`) và **fire-and-forget** (`enqueueMail`)
- In-memory queue đảm bảo email được gửi tuần tự, không block request

**Cách dùng:**

```typescript
import { Injectable } from '@nestjs/common';
import { MailService } from '~/modules/@share/services/mail.service';

@Injectable()
export class YourService {
  constructor(private readonly mailService: MailService) {}

  // ─── Gửi ngay (await — block cho đến khi gửi xong) ──────────────────────
  async sendWelcomeEmail(userEmail: string, name: string) {
    await this.mailService.sendMail({
      to: userEmail,
      subject: `Chào mừng ${name}!`,
      html: `<h1>Xin chào ${name}</h1><p>Cảm ơn bạn đã đăng ký.</p>`,
    });
  }

  // ─── Gửi background (non-blocking, queue) ────────────────────────────────
  async sendNotificationAfterResponse(userEmail: string) {
    // Gọi xong trả response ngay, email gửi background
    this.mailService.enqueueMail({
      to: userEmail,
      subject: 'Thông báo đơn hàng',
      html: `<p>Đơn hàng của bạn đã được xác nhận.</p>`,
      // from: 'custom@example.com'  // Tùy chọn — mặc định dùng SES_FROM từ .env
    });
  }
}
```

**Cấu hình .env cần thiết:** `SES_HOST`, `SES_PORT`, `SES_USER`, `SES_PASS`, `SES_FROM`

> ⚠️ Nếu thiếu SMTP config, service vẫn khởi động bình thường nhưng sẽ **log warning** và bỏ qua lệnh gửi mail — không crash app.

---

### 4.3 UploadFileService

**File:** `src/modules/@share/services/upload-file.service.ts`

**Tính năng:**
- Upload file lên AWS S3
- Hỗ trợ upload đơn lẻ và batch nhiều file

**Cách dùng:**

```typescript
import { Injectable } from '@nestjs/common';
import { UploadFileService } from '~/modules/@share/services/upload-file.service';

@Injectable()
export class YourService {
  constructor(private readonly uploadFileService: UploadFileService) {}

  // ─── Upload 1 file ────────────────────────────────────────────────────────
  async uploadAvatar(fileBuffer: Buffer, userId: string) {
    const result = await this.uploadFileService.uploadFile(
      fileBuffer,
      `avatars/${userId}.jpg`,    // key — sẽ prefix thêm LINK_UPLOAD_S3 từ .env
      'image/jpeg',               // contentType (tùy chọn)
    );
    return result.Location;       // URL public của file trên S3
  }

  // ─── Upload nhiều file cùng lúc ──────────────────────────────────────────
  async uploadProductImages(files: Buffer[], productId: string) {
    const results = await this.uploadFileService.uploadMultipleFiles(
      files.map((file, i) => ({
        file,
        key: `products/${productId}/image-${i}.jpg`,
        contentType: 'image/jpeg',
      })),
    );
    return results.map(r => r.Location);
  }
}
```

**Built-in Endpoint:**
```
POST /api/publics/share/upload-file  — Upload file trực tiếp qua API
```

**Cấu hình .env cần thiết:** `AWS_S3_ACCESS_KEY_ID`, `AWS_S3_SECRET_ACCESS_KEY`, `AWS_S3_BUCKET_NAME`, `LINK_UPLOAD_S3`

---

## 5. Connectors

**Thư mục:** `src/common/connectors/`

Tất cả HTTP connector đều được tập trung tại đây. Import qua `~/common/connectors`.

---

### 5.1 optionalApiConnector

Connector HTTP đa năng, **không có baseURL cố định** — dùng để gọi bất kỳ API nào.

```typescript
import { optionalApiConnector } from '~/common/connectors';

// GET request
const data = await optionalApiConnector.get(
  'https://api.example.com/users',
  { page: 1, limit: 10 },           // params
  { headers: { Authorization: `Bearer ${token}` } }  // config
);

// POST request
const result = await optionalApiConnector.post(
  'https://api.example.com/orders',
  { productId: 'ABC', quantity: 2 }, // body
);

// PUT / PATCH / DELETE
await optionalApiConnector.put('https://api.example.com/users/1', { name: 'New Name' });
await optionalApiConnector.patch('https://api.example.com/users/1', { status: 'active' });
await optionalApiConnector.delete('https://api.example.com/users/1');

// Form upload
await optionalApiConnector.postForm('https://api.example.com/upload', formData);
```

**Timeout:** 2 phút. **Error handling:** ném lỗi nguyên gốc (caller tự handle).

---

### 5.2 geoApiConnector

Connector gọi Geo/Province API của Việt Nam (`provinces.open-api.vn`).

```typescript
import { geoApiConnector } from '~/common/connectors';

// Lấy danh sách tỉnh/thành phố
const provinces = await geoApiConnector.get('/api/p/');

// Lấy tỉnh kèm quận/huyện
const provinceWithDistricts = await geoApiConnector.get('/api/p/01', { depth: 2 });

// Lấy quận/huyện kèm phường/xã
const district = await geoApiConnector.get('/api/d/001', { depth: 2 });
```

---

### 5.3 graphqlApiConnector

Connector gọi GraphQL API.

```typescript
import { graphqlApiConnector } from '~/common/connectors';

interface UserData {
  user: { id: string; name: string; email: string };
}

const result = await graphqlApiConnector.call<UserData>(
  'https://api.example.com/graphql',
  {
    query: `
      query GetUser($id: ID!) {
        user(id: $id) {
          id
          name
          email
        }
      }
    `,
    operationName: 'GetUser',   // optional, default: 'MyQuery'
    extensions: { variables: { id: '123' } },
  }
);
// result = { user: { id: '123', name: '...', email: '...' } }
```

---

### 5.4 bugLogConnector & createBotLog

Connector gửi error log đến Telegram Bot/Log Server.

**`createBotLog`** là hàm **fire-and-forget** — gọi trong catch block để ghi log lỗi tập trung.

```typescript
import { createBotLog } from '~/common/connectors';

@Injectable()
export class YourService {
  async syncDataFromOdoo() {
    try {
      const result = await optionalApiConnector.get('https://odoo.example.com/api/products');
      return result;
    } catch (err) {
      // Gửi log về Telegram group / Log server
      // Tự động skip nếu lỗi 400/401/404 (không cần notify)
      // Tự động skip nếu ENVIRONMENT === 'LOCAL'
      await createBotLog(err);
      throw err;
    }
  }
}
```

**Hành vi của `createBotLog`:**
- ✅ Gửi log khi: lỗi 5xx, timeout, network error
- ⏭️ Bỏ qua khi: lỗi 400, 401, 404 (validation/auth — không cần alert)
- ⏭️ Bỏ qua khi: `ENVIRONMENT === 'LOCAL'`
- 📦 Payload gửi đi gồm: project name, source code, environment, error body, request info, timestamp

**Cấu hình .env cần thiết:** `LOG_URL`, `PROJECT_NAME`, `SOURCE_CODE`, `ENVIRONMENT`

---

## 6. Guard / Auth (APE SSO)

**Thư mục:** `src/modules/@guards/ape-sso-auth/`

APE SSO là hệ thống Single Sign-On nội bộ dùng OAuth2. Base source đã cấu hình sẵn guard và strategy.

**Cách bảo vệ endpoint bằng APE SSO:**

```typescript
import { UseGuards } from '@nestjs/common';
import { ApeSsoAuthGuard } from '~/modules/@guards/ape-sso-auth';

@Controller('auth')
export class AuthController {
  // Endpoint khởi tạo OAuth2 flow — redirect user đến APE SSO login page
  @Get('login')
  @UseGuards(ApeSsoAuthGuard)
  login() {
    // Tự động redirect, không cần code thêm
  }

  // Callback sau khi APE SSO xác thực xong
  @Get('callback')
  @UseGuards(ApeSsoAuthGuard)
  callback(@Request() req) {
    const user = req.user;
    // user = { id, username, fullName, avatar, tenantId, redirectUri }
    // Xử lý tạo JWT token hoặc session tại đây
    return { token: 'your-jwt-token', user };
  }
}
```

**Cấu hình .env cần thiết:** `APE_SSO_URL`, `APE_CLIENT_ID`, `APE_CLIENT_SECRET`, `APE_CALLBACK_URL`

**User profile trả về sau xác thực:**
```typescript
interface ApeSsoUserInfo {
  id: string;
  username: string;
  fullName: string;
  avatar: string;
  tenantId: string;
  redirectUri: string;  // URI redirect sau đăng nhập (từ query.state)
}
```

---

## 7. System Infrastructure

Các thành phần bên dưới được đăng ký **tự động** trong `main.ts` — không cần cấu hình thêm khi tạo module mới.

### 7.1 LoggingInterceptor (Telegram Performance Alert)

Interceptor giám sát **hiệu năng** mỗi request và gửi cảnh báo lên Telegram khi vượt ngưỡng.

**Cấu hình ngưỡng qua .env:**
```env
PERF_THRESHOLD_DURATION=1000   # Cảnh báo nếu response time > 1000ms
PERF_THRESHOLD_MEMORY=10       # Cảnh báo nếu RAM tăng > 10MB
PERF_THRESHOLD_CPU=100         # Cảnh báo nếu CPU time > 100ms
```

**Message Telegram mẫu:**
```
🚀 [MY-SERVICE] PERFORMANCE ALERT
────────────────────
📍 Project: `MY-SERVICE` | Env: `PRODUCTION`
🏗 Source: `ape_my_service`
🆔 Pod ID: `pod-abc-123`
────────────────────
🔴 Issue: 🐢 Slow 🐘 Memory
🛣 Route: `POST /api/client/orders`
🧩 Handler: `OrderController.create`
────────────────────
📊 Execution Metrics (Diff):
• ⏱ Time: `1523.45ms` / 1000ms
• 💾 RAM: `15.23MB` / 10MB
• ⚙️ CPU: `45.12ms` / 100ms
```

**Cấu hình .env cần thiết:** `TELEGRAM_BOT_TOKEN`, `TELEGRAM_GROUP_ID`, `PROJECT_NAME`, `SOURCE_CODE`, `ENVIRONMENT`

---

### 7.2 HttpExceptionFilter

Filter xử lý tất cả exception và format response lỗi dạng chuẩn.

**Response format lỗi:**
```json
{
  "httpCode": 400,
  "message": "Validation failed",
  "errors": ["email must be an email", "name should not be empty"]
}
```

**Các exception class có thể dùng:**
```typescript
import { BusinessException, ValidateException } from '~/@systems/exceptions';

// BusinessException — lỗi nghiệp vụ (400)
throw new BusinessException('Không đủ số dư tài khoản');

// ValidateException — lỗi validate (422)
throw new ValidateException(['Email không hợp lệ', 'Tên không được để trống']);

// HttpException thông thường (NestJS built-in)
import { NotFoundException } from '@nestjs/common';
throw new NotFoundException('Không tìm thấy tài nguyên');
```

---

### 7.3 Middlewares

| Middleware | File | Chức năng |
|-----------|------|-----------|
| `ContextMiddleware` | `context.middleware.ts` | Lưu request context (user info, tenant...) vào AsyncLocalStorage |
| `LoggerMiddleware` | `logger.middleware.ts` | Log thông tin mỗi request đến (method, url, IP) |

Cả hai được đăng ký tự động — không cần cấu hình thêm.

---

## 8. Common Helpers

**Thư mục:** `src/common/helpers/`
**Import:** `~/common/helpers`

| Helper | Export | Chức năng |
|--------|--------|-----------|
| `parserHelper` | `parserHelper.stringToBoolean(str)` | Parse string → boolean |
| `validateHelper` | `validateHelper.validateConfig(data, Class)` | Validate object theo class-validator |
| `numberHelper` | (xem file) | Các hàm xử lý số |
| `fileHelper` | (xem file) | Các hàm xử lý file |
| `generateCodeHelper` | `generateCodeHelper.uuidNoDash()` | UUID không dấu gạch ngang |
| | `generateCodeHelper.generateReferralCode()` | Mã referral 8 ký tự |
| | `generateCodeHelper.generateTicketNumber()` | Số ticket 6 chữ số |
| | `generateCodeHelper.generateCustomerCode(prefix)` | Mã khách hàng dạng `PREFIX-YYYYMMDD-XXXXXXXXXX` |

**Ví dụ:**
```typescript
import { generateCodeHelper, parserHelper } from '~/common/helpers';

const id = generateCodeHelper.uuidNoDash();        // 'A1B2C3D4E5F6...'
const code = generateCodeHelper.generateReferralCode(); // 'Xk9mP2nQ'
const isActive = parserHelper.stringToBoolean('true'); // true
```

---

## 9. Common Constants

**Thư mục:** `src/common/constants/`

| Constant | File | Giá trị mặc định |
|----------|------|-----------------|
| `CACHE_TTL.DEFAULT` | `cache.ts` | 5 phút (override qua `CACHE_TTL_DEFAULT` env) |
| `CACHE_TTL.DETAIL` | `cache.ts` | 5 phút (override qua `CACHE_TTL_DETAIL` env) |
| `CACHE_TTL.LIST` | `cache.ts` | 5 phút (override qua `CACHE_TTL_LIST` env) |
| `GLOBAL_PREFIX.API` | `global-prefix.ts` | `/api` |
| `KEY_HEADER.*` | `key-header.ts` | Header keys chuẩn (Authorization, X-Tenant-Id...) |
| `KEY_SESSION_CONTEXT.*` | `key-session-context.ts` | Keys cho session context |
| `REGEX_PATTERN.*` | `regex-pattern.ts` | Phone, email, password regex patterns |

**Ví dụ dùng CACHE_TTL:**
```typescript
import { CACHE_TTL } from '~/common/constants';
import { RedisService } from '~/modules/@share/services/redis.service';

await this.redisService.set('cities', data, CACHE_TTL.LIST / 1000); // TTL tính bằng giây
```

---

## 10. Hướng dẫn tạo Module mới

### Bước 1: Tạo file module

```typescript
// src/modules/client/product/product.module.ts
import { MiddlewareConsumer, NestModule } from '@nestjs/common';
import { ChildModule, lazyLoadClasses } from 'ape-nestjs-typeorm3-kit';
import { REFIX_MODULE } from '../../config-module';
import { PrimaryRepoModule } from '~/domains/primary/primary-repo.module';

const controllers = lazyLoadClasses(__dirname, ['.controller']);
const services = lazyLoadClasses(__dirname, ['.service']);

@ChildModule({
  prefix: REFIX_MODULE.client,
  imports: [PrimaryRepoModule],   // Import repo module để dùng entities
  providers: [...services],
  controllers: [...controllers],
})
export class ProductModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {}
}
```

### Bước 2: Tạo service (inject GlobalService trực tiếp)

```typescript
// src/modules/client/product/product.service.ts
import { Injectable } from '@nestjs/common';
import { RedisService } from '~/modules/@share/services/redis.service';
import { MailService } from '~/modules/@share/services/mail.service';
import { UploadFileService } from '~/modules/@share/services/upload-file.service';
import { CACHE_TTL } from '~/common/constants';
import { createBotLog, optionalApiConnector } from '~/common/connectors';

@Injectable()
export class ProductService {
  constructor(
    // ✅ Inject trực tiếp — không cần import ShareModule
    private readonly redisService: RedisService,
    private readonly mailService: MailService,
    private readonly uploadFileService: UploadFileService,
  ) {}

  async listProducts() {
    // Dùng cache-aside pattern
    return this.redisService.wrap(
      'products:all',
      () => this.fetchFromDB(),
      CACHE_TTL.LIST / 1000,
    );
  }

  async syncFromExternal() {
    try {
      return await optionalApiConnector.get('https://external-api.com/products');
    } catch (err) {
      await createBotLog(err); // Gửi alert Telegram
      throw err;
    }
  }

  private async fetchFromDB() {
    // ... TypeORM query
  }
}
```

### Bước 3: Tạo controller

```typescript
// src/modules/client/product/product.controller.ts
import { Get } from '@nestjs/common';
import { DefController, DefGet } from 'ape-nestjs-typeorm3-kit';
import { ProductService } from './product.service';

@DefController('products')
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  @DefGet('list')
  list() {
    return this.productService.listProducts();
  }
}
```

---

## 📌 Tóm tắt nhanh

| Cần dùng | Import từ |
|----------|-----------|
| Redis Cache | `inject RedisService` (global, không cần import module) |
| Gửi Email | `inject MailService` (global) |
| Upload S3 | `inject UploadFileService` (global) |
| Gọi HTTP API bên ngoài | `import { optionalApiConnector } from '~/common/connectors'` |
| Gọi Geo API VN | `import { geoApiConnector } from '~/common/connectors'` |
| Gọi GraphQL | `import { graphqlApiConnector } from '~/common/connectors'` |
| Gửi error log Telegram | `import { createBotLog } from '~/common/connectors'` |
| Generate code/uuid | `import { generateCodeHelper } from '~/common/helpers'` |
| Parse environment | `import { configEnv } from '~/@config/env'` |
| Throw lỗi nghiệp vụ | `import { BusinessException } from '~/@systems/exceptions'` |
| APE SSO Guard | `import { ApeSsoAuthGuard } from '~/modules/@guards/ape-sso-auth'` |
