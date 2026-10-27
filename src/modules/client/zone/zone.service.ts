import { Injectable } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { ILike } from "typeorm";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import { NSWarehouse } from "~/common/enums";
import { WarehouseRepo, ZoneRepo } from "~/domains/primary";
import { clientSessionContext } from "../client-session.context";
import {
  applyWarehouseScopeToWhere,
  assertWarehouseAccess,
} from "../@utils/warehouse-scope.util";
import { CreateZoneDto, ListZoneDto, UpdateZoneDto } from "./dto";

@Injectable()
export class ZoneService {
  constructor(
    @InjectRepo(ZoneRepo) private readonly zoneRepo: ZoneRepo,
    @InjectRepo(WarehouseRepo) private readonly warehouseRepo: WarehouseRepo,
  ) {}

  private async assertParentWarehouse(warehouseId: string) {
    const tenantId = clientSessionContext.tenantId;
    const warehouse = await this.warehouseRepo.findOne({
      where: { id: warehouseId, tenantId },
    });
    if (!warehouse) throw new BusinessException("Warehouse not found");
    assertWarehouseAccess(warehouse.id);
    return warehouse;
  }

  async list(params: ListZoneDto) {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };
    if (params.warehouseId) where.warehouseId = params.warehouseId;
    if (params.status) where.status = params.status;
    if (params.search) where.name = ILike(`%${params.search}%`);
    applyWarehouseScopeToWhere(where);

    return this.zoneRepo.findPagination(
      {
        where,
        relations: { warehouse: true },
        order: { createdDate: "DESC" },
      },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );
  }

  async detail(id: string) {
    const tenantId = clientSessionContext.tenantId;
    const zone = await this.zoneRepo.findOne({ where: { id, tenantId } });
    if (!zone) throw new BusinessException("Zone not found");
    assertWarehouseAccess(zone.warehouseId);
    return zone;
  }

  @Transactional()
  async create(data: CreateZoneDto) {
    await this.assertParentWarehouse(data.warehouseId);
    const tenantId = clientSessionContext.tenantId;
    const exists = await this.zoneRepo.findOne({
      where: {
        tenantId,
        warehouseId: data.warehouseId,
        code: data.code,
      },
    });
    if (exists) throw new BusinessException("Zone code already exists in warehouse");

    return this.zoneRepo.save(
      this.zoneRepo.create({
        ...data,
        tenantId,
        status: data.status ?? NSWarehouse.EStatus.ACTIVE,
      }),
    );
  }

  @Transactional()
  async update(id: string, data: UpdateZoneDto) {
    const zone = await this.detail(id);
    if (data.warehouseId && data.warehouseId !== zone.warehouseId) {
      await this.assertParentWarehouse(data.warehouseId);
    }
    Object.assign(zone, data);
    return this.zoneRepo.save(zone);
  }

  @Transactional()
  async active(id: string) {
    const zone = await this.detail(id);
    zone.status = NSWarehouse.EStatus.ACTIVE;
    return this.zoneRepo.save(zone);
  }

  @Transactional()
  async inActive(id: string) {
    const zone = await this.detail(id);
    zone.status = NSWarehouse.EStatus.INACTIVE;
    return this.zoneRepo.save(zone);
  }
}
