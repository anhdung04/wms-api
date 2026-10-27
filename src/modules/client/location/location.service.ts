import { Injectable } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { ILike } from "typeorm";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import { NSLocation } from "~/common/enums";
import { LevelRepo, LocationRepo } from "~/domains/primary";
import { clientSessionContext } from "../client-session.context";
import {
  applyWarehouseScopeToWhere,
  assertWarehouseAccess,
} from "../@utils/warehouse-scope.util";
import { CreateLocationDto, ListLocationDto, UpdateLocationDto } from "./dto";

@Injectable()
export class LocationService {
  constructor(
    @InjectRepo(LocationRepo) private readonly locationRepo: LocationRepo,
    @InjectRepo(LevelRepo) private readonly levelRepo: LevelRepo,
  ) {}

  private async resolveLevel(levelId: string) {
    const tenantId = clientSessionContext.tenantId;
    const level = await this.levelRepo.findOne({
      where: { id: levelId, tenantId },
      relations: { rack: { aisle: { zone: true } } },
    });
    if (!level) throw new BusinessException("Level not found");
    const warehouseId = level.rack.aisle.zone.warehouseId;
    assertWarehouseAccess(warehouseId);
    return { level, warehouseId };
  }

  async list(params: ListLocationDto) {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };
    if (params.warehouseId) where.warehouseId = params.warehouseId;
    if (params.levelId) where.levelId = params.levelId;
    if (params.status) where.status = params.status;
    if (params.locationType) where.locationType = params.locationType;
    if (params.search) where.code = ILike(`%${params.search}%`);
    applyWarehouseScopeToWhere(where);

    return this.locationRepo.findPagination(
      {
        where,
        relations: { warehouse: true, level: true },
        order: { createdDate: "DESC" },
      },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );
  }

  async detail(id: string) {
    const tenantId = clientSessionContext.tenantId;
    const location = await this.locationRepo.findOne({
      where: { id, tenantId },
    });
    if (!location) throw new BusinessException("Location not found");
    assertWarehouseAccess(location.warehouseId);
    return location;
  }

  @Transactional()
  async create(data: CreateLocationDto) {
    const { warehouseId } = await this.resolveLevel(data.levelId);
    const tenantId = clientSessionContext.tenantId;
    const exists = await this.locationRepo.findOne({
      where: { tenantId, warehouseId, code: data.code },
    });
    if (exists) {
      throw new BusinessException("Location code already exists in warehouse");
    }

    return this.locationRepo.save(
      this.locationRepo.create({
        ...data,
        tenantId,
        warehouseId,
        locationType: data.locationType ?? NSLocation.ELocationType.STORAGE,
        status: data.status ?? NSLocation.EStatus.ACTIVE,
        currentPallets: 0,
      }),
    );
  }

  @Transactional()
  async update(id: string, data: UpdateLocationDto) {
    const location = await this.detail(id);
    if (data.levelId && data.levelId !== location.levelId) {
      const { warehouseId } = await this.resolveLevel(data.levelId);
      location.warehouseId = warehouseId;
    }
    Object.assign(location, data);
    return this.locationRepo.save(location);
  }

  @Transactional()
  async active(id: string) {
    const location = await this.detail(id);
    location.status = NSLocation.EStatus.ACTIVE;
    return this.locationRepo.save(location);
  }

  @Transactional()
  async inActive(id: string) {
    const location = await this.detail(id);
    location.status = NSLocation.EStatus.INACTIVE;
    return this.locationRepo.save(location);
  }
}
