# Core Source API - Agent Instructions

## Overview
NestJS + TypeORM 3 + PostgreSQL backend API using `ape-nestjs-typeorm3-kit` library.

## Critical: Always use `ape-nestjs-typeorm3-kit`
- Controllers: `DefController`, `DefGet`, `DefPost`, `DefPut`, `DefPatch`, `DefDelete`
- Repositories: `DefEntityRepository`, `InjectRepo`
- Modules: `ChildModule`, `lazyLoadClasses`
- Transactions: `DefTransaction`
- DO NOT use native NestJS `@Controller`, `@Get`, `@Post` directly.

## Where to create files
- Entity: `src/domains/primary/{name}/{name}.entity.ts` (extend `PrimaryBaseEntity`)
- Repo: `src/domains/primary/{name}/{name}.repo.ts` (use `@DefEntityRepository`, extend `PrimaryRepo<Entity>`)
- Export both in: `src/domains/primary/index.ts`
- Service: `src/modules/client/{feature}/{feature}.service.ts` (auto-loaded)
- Controller: `src/modules/client/{feature}/{feature}.controller.ts` (auto-loaded)
- DTO: `src/modules/client/{feature}/dto/index.ts`

## Import alias
`~/` maps to `src/`. Always use for cross-module imports.

## Full reference
See `ARCHITECTURE.md` in project root for complete documentation.
