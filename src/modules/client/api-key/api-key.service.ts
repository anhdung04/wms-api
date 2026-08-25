import { Injectable } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import * as bcrypt from "bcrypt";
import { randomBytes } from "crypto";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import { ApiKeyRepo } from "~/domains/primary";
import { ApiKeyEntity } from "~/domains/primary/api-key/api-key.entity";
import { clientSessionContext } from "../client-session.context";
import { CreateApiKeyDto, ListApiKeyDto, UpdateApiKeyDto } from "./dto";

@Injectable()
export class ApiKeyService {
  constructor(
    @InjectRepo(ApiKeyRepo) private readonly apiKeyRepo: ApiKeyRepo,
  ) {}

  async list(params: ListApiKeyDto) {
    const tenantId = clientSessionContext.tenantId;
    const page = await this.apiKeyRepo.findPagination(
      { where: { tenantId }, order: { createdDate: "DESC" } },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );
    return this.stripHashes(page);
  }

  /** Returns raw key once — store it client-side; hash only is persisted. */
  @Transactional()
  async create(dto: CreateApiKeyDto) {
    const tenantId = clientSessionContext.tenantId;
    const rawKey = `wms_live_${randomBytes(16).toString("hex")}`;
    const keyPrefix = rawKey.slice(0, 16);
    const keyHash = await bcrypt.hash(rawKey, 10);

    const saved = await this.apiKeyRepo.save(
      this.apiKeyRepo.create({
        tenantId,
        name: dto.name,
        keyPrefix,
        keyHash,
        scopes: dto.scopes,
        isActive: true,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
        warehouseIds: dto.warehouseIds?.length ? dto.warehouseIds : null,
      }),
    );

    return {
      id: saved.id,
      name: saved.name,
      keyPrefix: saved.keyPrefix,
      scopes: saved.scopes,
      isActive: saved.isActive,
      expiresAt: saved.expiresAt,
      apiKey: rawKey,
    };
  }

  @Transactional()
  async update(id: string, dto: UpdateApiKeyDto) {
    const row = await this.findOrFail(id);
    if (dto.name !== undefined) row.name = dto.name;
    if (dto.scopes !== undefined) row.scopes = dto.scopes;
    if (dto.isActive !== undefined) row.isActive = dto.isActive;
    if (dto.warehouseIds !== undefined) {
      row.warehouseIds = dto.warehouseIds.length ? dto.warehouseIds : null;
    }
    const saved = await this.apiKeyRepo.save(row);
    return this.toPublic(saved);
  }

  @Transactional()
  async revoke(id: string) {
    const row = await this.findOrFail(id);
    row.isActive = false;
    const saved = await this.apiKeyRepo.save(row);
    return this.toPublic(saved);
  }

  private async findOrFail(id: string) {
    const tenantId = clientSessionContext.tenantId;
    const row = await this.apiKeyRepo.findOne({ where: { id, tenantId } });
    if (!row) throw new BusinessException("API key not found");
    return row;
  }

  private toPublic(row: ApiKeyEntity) {
    const { keyHash: _hash, ...rest } = row;
    return rest;
  }

  private stripHashes(page: unknown) {
    if (!page || typeof page !== "object") return page;
    const result = { ...(page as Record<string, unknown>) };
    for (const key of ["data", "items", "records"]) {
      const list = result[key];
      if (Array.isArray(list)) {
        result[key] = list.map((row) =>
          row && typeof row === "object"
            ? this.toPublic(row as ApiKeyEntity)
            : row,
        );
      }
    }
    return result;
  }
}
