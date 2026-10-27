import { Injectable } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { ILike } from "typeorm";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import { NSWarehouse } from "~/common/enums";
import { AisleRepo, ZoneRepo } from "~/domains/primary";
import { clientSessionContext } from "../client-session.context";
import {
  assertWarehouseAccess,
  buildRelationWarehouseFilter,
} from "../@utils/warehouse-scope.util";
import { CreateAisleDto, ListAisleDto, UpdateAisleDto } from "./dto";

@Injectable()
export class AisleService {
  constructor(
    @InjectRepo(AisleRepo) private readonly aisleRepo: AisleRepo,
    @InjectRepo(ZoneRepo) private readonly zoneRepo: ZoneRepo,
  ) {}

  private async resolveZone(zoneId: string) {
    const tenantId = clientSessionContext.tenantId;
    const zone = await this.zoneRepo.findOne({ where: { id: zoneId, tenantId } });
    if (!zone) throw new BusinessException("Zone not found");
    assertWarehouseAccess(zone.warehouseId);
    return zone;
  }

  async list(params: ListAisleDto) {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };
    if (params.zoneId) where.zoneId = params.zoneId;
    if (params.status) where.status = params.status;
    if (params.search) where.name = ILike(`%${params.search}%`);

    const zoneFilter = buildRelationWarehouseFilter();
    if (zoneFilter) where.zone = zoneFilter;

    return this.aisleRepo.findPagination(
      {
        where,
        relations: { zone: true },
        order: { createdDate: "DESC" },
      },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );
  }

  async detail(id: string) {
    const tenantId = clientSessionContext.tenantId;
    const aisle = await this.aisleRepo.findOne({
      where: { id, tenantId },
      relations: { zone: true },
    });
    if (!aisle) throw new BusinessException("Aisle not found");
    assertWarehouseAccess(aisle.zone.warehouseId);
    return aisle;
  }

  @Transactional()
  async create(data: CreateAisleDto) {
    await this.resolveZone(data.zoneId);
    const tenantId = clientSessionContext.tenantId;
    const exists = await this.aisleRepo.findOne({
      where: { tenantId, zoneId: data.zoneId, code: data.code },
    });
    if (exists) throw new BusinessException("Aisle code already exists in zone");

    return this.aisleRepo.save(
      this.aisleRepo.create({
        ...data,
        tenantId,
        status: data.status ?? NSWarehouse.EStatus.ACTIVE,
      }),
    );
  }

  @Transactional()
  async update(id: string, data: UpdateAisleDto) {
    const aisle = await this.detail(id);
    if (data.zoneId && data.zoneId !== aisle.zoneId) {
      await this.resolveZone(data.zoneId);
    }
    Object.assign(aisle, data);
    return this.aisleRepo.save(aisle);
  }

  @Transactional()
  async active(id: string) {
    const aisle = await this.detail(id);
    aisle.status = NSWarehouse.EStatus.ACTIVE;
    return this.aisleRepo.save(aisle);
  }

  @Transactional()
  async inActive(id: string) {
    const aisle = await this.detail(id);
    aisle.status = NSWarehouse.EStatus.INACTIVE;
    return this.aisleRepo.save(aisle);
  }
}
