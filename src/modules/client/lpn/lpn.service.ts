import { Injectable } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { ILike } from "typeorm";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import { NSLpn } from "~/common/enums";
import { LocationRepo, LpnRepo, WarehouseRepo } from "~/domains/primary";
import { clientSessionContext } from "../client-session.context";
import {
  applyWarehouseScopeToWhere,
  assertWarehouseAccess,
} from "../@utils/warehouse-scope.util";
import { CreateLpnDto, ListLpnDto, UpdateLpnDto } from "./dto";

@Injectable()
export class LpnService {
  constructor(
    @InjectRepo(LpnRepo) private readonly lpnRepo: LpnRepo,
    @InjectRepo(WarehouseRepo) private readonly warehouseRepo: WarehouseRepo,
    @InjectRepo(LocationRepo) private readonly locationRepo: LocationRepo,
  ) {}

  async list(params: ListLpnDto) {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };
    if (params.warehouseId) where.warehouseId = params.warehouseId;
    if (params.status) where.status = params.status;
    if (params.search) where.lpnNumber = ILike(`%${params.search}%`);
    applyWarehouseScopeToWhere(where);

    return this.lpnRepo.findPagination(
      { where, order: { createdDate: "DESC" } },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );
  }

  async detail(id: string) {
    const tenantId = clientSessionContext.tenantId;
    const lpn = await this.lpnRepo.findOne({ where: { id, tenantId } });
    if (!lpn) throw new BusinessException("LPN not found");
    assertWarehouseAccess(lpn.warehouseId);
    return lpn;
  }

  @Transactional()
  async create(data: CreateLpnDto) {
    const tenantId = clientSessionContext.tenantId;
    const warehouse = await this.warehouseRepo.findOne({
      where: { id: data.warehouseId, tenantId },
    });
    if (!warehouse) throw new BusinessException("Warehouse not found");
    assertWarehouseAccess(warehouse.id);

    if (data.locationId) {
      const location = await this.locationRepo.findOne({
        where: { id: data.locationId, tenantId },
      });
      if (!location) throw new BusinessException("Location not found");
      if (location.warehouseId !== warehouse.id) {
        throw new BusinessException("Location warehouse mismatch");
      }
    }

    const exists = await this.lpnRepo.findOne({
      where: { tenantId, lpnNumber: data.lpnNumber },
    });
    if (exists) throw new BusinessException("LPN number already exists in tenant");

    return this.lpnRepo.save(
      this.lpnRepo.create({
        ...data,
        tenantId,
        status: data.status ?? NSLpn.EStatus.AVAILABLE,
      }),
    );
  }

  @Transactional()
  async update(id: string, data: UpdateLpnDto) {
    const lpn = await this.detail(id);
    if (data.lpnNumber && data.lpnNumber !== lpn.lpnNumber) {
      const exists = await this.lpnRepo.findOne({
        where: { tenantId: lpn.tenantId, lpnNumber: data.lpnNumber },
      });
      if (exists) {
        throw new BusinessException("LPN number already exists in tenant");
      }
    }
    if (data.warehouseId && data.warehouseId !== lpn.warehouseId) {
      assertWarehouseAccess(data.warehouseId);
    }
    Object.assign(lpn, data);
    return this.lpnRepo.save(lpn);
  }
}
