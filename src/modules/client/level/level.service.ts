import { Injectable } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { ILike } from "typeorm";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import { NSWarehouse } from "~/common/enums";
import { LevelRepo, RackRepo } from "~/domains/primary";
import { clientSessionContext } from "../client-session.context";
import {
  assertWarehouseAccess,
  buildRelationWarehouseFilter,
} from "../@utils/warehouse-scope.util";
import { CreateLevelDto, ListLevelDto, UpdateLevelDto } from "./dto";

@Injectable()
export class LevelService {
  constructor(
    @InjectRepo(LevelRepo) private readonly levelRepo: LevelRepo,
    @InjectRepo(RackRepo) private readonly rackRepo: RackRepo,
  ) {}

  private async resolveRack(rackId: string) {
    const tenantId = clientSessionContext.tenantId;
    const rack = await this.rackRepo.findOne({
      where: { id: rackId, tenantId },
      relations: { aisle: { zone: true } },
    });
    if (!rack) throw new BusinessException("Rack not found");
    assertWarehouseAccess(rack.aisle.zone.warehouseId);
    return rack;
  }

  async list(params: ListLevelDto) {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };
    if (params.rackId) where.rackId = params.rackId;
    if (params.status) where.status = params.status;
    if (params.search) where.name = ILike(`%${params.search}%`);

    const zoneFilter = buildRelationWarehouseFilter();
    if (zoneFilter) where.rack = { aisle: { zone: zoneFilter } };

    return this.levelRepo.findPagination(
      {
        where,
        relations: { rack: true },
        order: { createdDate: "DESC" },
      },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );
  }

  async detail(id: string) {
    const tenantId = clientSessionContext.tenantId;
    const level = await this.levelRepo.findOne({
      where: { id, tenantId },
      relations: { rack: { aisle: { zone: true } } },
    });
    if (!level) throw new BusinessException("Level not found");
    assertWarehouseAccess(level.rack.aisle.zone.warehouseId);
    return level;
  }

  @Transactional()
  async create(data: CreateLevelDto) {
    await this.resolveRack(data.rackId);
    const tenantId = clientSessionContext.tenantId;
    const exists = await this.levelRepo.findOne({
      where: { tenantId, rackId: data.rackId, code: data.code },
    });
    if (exists) throw new BusinessException("Level code already exists in rack");

    return this.levelRepo.save(
      this.levelRepo.create({
        ...data,
        tenantId,
        status: data.status ?? NSWarehouse.EStatus.ACTIVE,
      }),
    );
  }

  @Transactional()
  async update(id: string, data: UpdateLevelDto) {
    const level = await this.detail(id);
    if (data.rackId && data.rackId !== level.rackId) {
      await this.resolveRack(data.rackId);
    }
    Object.assign(level, data);
    return this.levelRepo.save(level);
  }

  @Transactional()
  async active(id: string) {
    const level = await this.detail(id);
    level.status = NSWarehouse.EStatus.ACTIVE;
    return this.levelRepo.save(level);
  }

  @Transactional()
  async inActive(id: string) {
    const level = await this.detail(id);
    level.status = NSWarehouse.EStatus.INACTIVE;
    return this.levelRepo.save(level);
  }
}
