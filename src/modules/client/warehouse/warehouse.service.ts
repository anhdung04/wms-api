import { Injectable } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { ILike, IsNull } from "typeorm";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import { NSWarehouse } from "~/common/enums";
import {
  MemberRepo,
  WarehouseMemberRepo,
  WarehouseRepo,
} from "~/domains/primary";
import { clientSessionContext } from "../client-session.context";
import {
  applyWarehouseScopeToWhere,
  assertWarehouseAccess,
} from "../@utils/warehouse-scope.util";
import {
  AssignWarehouseMemberDto,
  CreateWarehouseDto,
  ListWarehouseDto,
  UpdateWarehouseDto,
} from "./dto";

@Injectable()
export class WarehouseService {
  constructor(
    @InjectRepo(WarehouseRepo) private readonly warehouseRepo: WarehouseRepo,
    @InjectRepo(WarehouseMemberRepo)
    private readonly warehouseMemberRepo: WarehouseMemberRepo,
    @InjectRepo(MemberRepo) private readonly memberRepo: MemberRepo,
  ) {}

  async list(params: ListWarehouseDto) {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };

    if (params.status) where.status = params.status;
    if (params.search) where.name = ILike(`%${params.search}%`);

    applyWarehouseScopeToWhere(where, "id");

    return this.warehouseRepo.findPagination(
      { where, order: { createdDate: "DESC" } },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );
  }

  async detail(id: string) {
    const tenantId = clientSessionContext.tenantId;
    const warehouse = await this.warehouseRepo.findOne({
      where: { id, tenantId },
    });
    if (!warehouse) throw new BusinessException("Warehouse not found");
    assertWarehouseAccess(warehouse.id);
    return warehouse;
  }

  @Transactional()
  async create(data: CreateWarehouseDto) {
    const tenantId = clientSessionContext.tenantId;
    const exists = await this.warehouseRepo.findOne({
      where: { tenantId, code: data.code },
    });
    if (exists) {
      throw new BusinessException("Warehouse code already exists in tenant");
    }

    const warehouse = this.warehouseRepo.create({
      ...data,
      tenantId,
      status: data.status ?? NSWarehouse.EStatus.ACTIVE,
    });
    return this.warehouseRepo.save(warehouse);
  }

  @Transactional()
  async update(id: string, data: UpdateWarehouseDto) {
    const warehouse = await this.detail(id);
    if (data.code && data.code !== warehouse.code) {
      const exists = await this.warehouseRepo.findOne({
        where: { tenantId: warehouse.tenantId, code: data.code },
      });
      if (exists) {
        throw new BusinessException("Warehouse code already exists in tenant");
      }
    }
    Object.assign(warehouse, data);
    return this.warehouseRepo.save(warehouse);
  }

  @Transactional()
  async active(id: string) {
    const warehouse = await this.detail(id);
    warehouse.status = NSWarehouse.EStatus.ACTIVE;
    return this.warehouseRepo.save(warehouse);
  }

  @Transactional()
  async inActive(id: string) {
    const warehouse = await this.detail(id);
    warehouse.status = NSWarehouse.EStatus.INACTIVE;
    return this.warehouseRepo.save(warehouse);
  }

  /** Assign TENANT_USER access to this warehouse (warehouse_member). */
  @Transactional()
  async assignMember(warehouseId: string, dto: AssignWarehouseMemberDto) {
    const warehouse = await this.detail(warehouseId);
    const tenantId = clientSessionContext.tenantId;

    const member = await this.memberRepo.findOne({
      where: { id: dto.memberId, tenantId },
    });
    if (!member) throw new BusinessException("Member not found");

    const existing = await this.warehouseMemberRepo.findOne({
      where: {
        warehouseId: warehouse.id,
        memberId: member.id,
        deletedAt: IsNull(),
      },
    });
    if (existing) return existing;

    const link = this.warehouseMemberRepo.create({
      tenantId,
      warehouseId: warehouse.id,
      memberId: member.id,
    });
    return this.warehouseMemberRepo.save(link);
  }
}
