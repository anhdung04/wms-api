import { Injectable } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import { NSNumbering } from "~/common/enums";
import { NumberingConfigRepo } from "~/domains/primary";
import { clientSessionContext } from "../client-session.context";
import {
  CreateNumberingConfigDto,
  ListNumberingConfigDto,
  UpdateNumberingConfigDto,
} from "./dto";

@Injectable()
export class NumberingConfigService {
  constructor(
    @InjectRepo(NumberingConfigRepo)
    private readonly repo: NumberingConfigRepo,
  ) {}

  async list(params: ListNumberingConfigDto) {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };
    if (params.entityType) where.entityType = params.entityType;

    return this.repo.findPagination(
      { where, order: { createdDate: "DESC" } },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );
  }

  async detail(id: string) {
    const tenantId = clientSessionContext.tenantId;
    const row = await this.repo.findOne({ where: { id, tenantId } });
    if (!row) throw new BusinessException("Numbering config not found");
    return row;
  }

  @Transactional()
  async create(data: CreateNumberingConfigDto) {
    const tenantId = clientSessionContext.tenantId;
    const exists = await this.repo.findOne({
      where: { tenantId, entityType: data.entityType },
    });
    if (exists) {
      throw new BusinessException(
        `Numbering config for ${data.entityType} already exists`,
      );
    }

    return this.repo.save(
      this.repo.create({
        tenantId,
        entityType: data.entityType,
        name: data.name,
        prefix: data.prefix,
        padLength: data.padLength ?? 4,
        currentValue: data.currentValue ?? 0,
        isActive: data.isActive ?? true,
        warehouseId: data.warehouseId ?? null,
      }),
    );
  }

  @Transactional()
  async update(id: string, data: UpdateNumberingConfigDto) {
    const row = await this.detail(id);
    if (data.entityType && data.entityType !== row.entityType) {
      const exists = await this.repo.findOne({
        where: { tenantId: row.tenantId, entityType: data.entityType },
      });
      if (exists) {
        throw new BusinessException(
          `Numbering config for ${data.entityType} already exists`,
        );
      }
    }
    Object.assign(row, data);
    return this.repo.save(row);
  }

  /**
   * Atomically allocate the next reference number for an entity type.
   * Prefers warehouse-scoped config when present, else tenant-wide.
   */
  @Transactional()
  async nextReference(
    entityType: NSNumbering.EEntityType,
    warehouseId?: string,
  ): Promise<string> {
    const tenantId = clientSessionContext.tenantId;

    let config =
      warehouseId != null
        ? await this.repo.findOne({
            where: {
              tenantId,
              entityType,
              warehouseId,
              isActive: true,
            },
          })
        : null;

    if (!config) {
      config = await this.repo
        .createQueryBuilder("c")
        .where("c.tenantId = :tenantId", { tenantId })
        .andWhere("c.entityType = :entityType", { entityType })
        .andWhere("c.isActive = true")
        .andWhere("c.warehouseId IS NULL")
        .getOne();
    }

    if (!config) {
      config = await this.repo.findOne({
        where: { tenantId, entityType, isActive: true },
      });
    }

    if (!config) {
      throw new BusinessException(
        `No active numbering config for ${entityType}; provide referenceNumber`,
      );
    }

    config.currentValue += 1;
    await this.repo.save(config);

    const padded = String(config.currentValue).padStart(config.padLength, "0");
    return `${config.prefix}${padded}`;
  }
}
