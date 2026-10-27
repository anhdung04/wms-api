import { Injectable } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { ILike } from "typeorm";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import { NSWarehouse } from "~/common/enums";
import { AisleRepo, RackRepo } from "~/domains/primary";
import { clientSessionContext } from "../client-session.context";
import {
  assertWarehouseAccess,
  buildRelationWarehouseFilter,
} from "../@utils/warehouse-scope.util";
import { CreateRackDto, ListRackDto, UpdateRackDto } from "./dto";

@Injectable()
export class RackService {
  constructor(
    @InjectRepo(RackRepo) private readonly rackRepo: RackRepo,
    @InjectRepo(AisleRepo) private readonly aisleRepo: AisleRepo,
  ) {}

  private async resolveAisle(aisleId: string) {
    const tenantId = clientSessionContext.tenantId;
    const aisle = await this.aisleRepo.findOne({
      where: { id: aisleId, tenantId },
      relations: { zone: true },
    });
    if (!aisle) throw new BusinessException("Aisle not found");
    assertWarehouseAccess(aisle.zone.warehouseId);
    return aisle;
  }

  async list(params: ListRackDto) {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };
    if (params.aisleId) where.aisleId = params.aisleId;
    if (params.status) where.status = params.status;
    if (params.search) where.name = ILike(`%${params.search}%`);

    const zoneFilter = buildRelationWarehouseFilter();
    if (zoneFilter) where.aisle = { zone: zoneFilter };

    return this.rackRepo.findPagination(
      {
        where,
        relations: { aisle: true },
        order: { createdDate: "DESC" },
      },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );
  }

  async detail(id: string) {
    const tenantId = clientSessionContext.tenantId;
    const rack = await this.rackRepo.findOne({
      where: { id, tenantId },
      relations: { aisle: { zone: true } },
    });
    if (!rack) throw new BusinessException("Rack not found");
    assertWarehouseAccess(rack.aisle.zone.warehouseId);
    return rack;
  }

  @Transactional()
  async create(data: CreateRackDto) {
    await this.resolveAisle(data.aisleId);
    const tenantId = clientSessionContext.tenantId;
    const exists = await this.rackRepo.findOne({
      where: { tenantId, aisleId: data.aisleId, code: data.code },
    });
    if (exists) throw new BusinessException("Rack code already exists in aisle");

    return this.rackRepo.save(
      this.rackRepo.create({
        ...data,
        tenantId,
        status: data.status ?? NSWarehouse.EStatus.ACTIVE,
      }),
    );
  }

  @Transactional()
  async update(id: string, data: UpdateRackDto) {
    const rack = await this.detail(id);
    if (data.aisleId && data.aisleId !== rack.aisleId) {
      await this.resolveAisle(data.aisleId);
    }
    Object.assign(rack, data);
    return this.rackRepo.save(rack);
  }

  @Transactional()
  async active(id: string) {
    const rack = await this.detail(id);
    rack.status = NSWarehouse.EStatus.ACTIVE;
    return this.rackRepo.save(rack);
  }

  @Transactional()
  async inActive(id: string) {
    const rack = await this.detail(id);
    rack.status = NSWarehouse.EStatus.INACTIVE;
    return this.rackRepo.save(rack);
  }
}
