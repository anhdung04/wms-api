import { Injectable } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { In } from "typeorm";
import { NSInbound, NSOutbound } from "~/common/enums";
import {
  InboundRepo,
  InventoryRepo,
  OutboundRepo,
} from "~/domains/primary";
import { clientSessionContext } from "../client-session.context";
import {
  applyWarehouseScopeToQueryBuilder,
  applyWarehouseScopeToWhere,
  assertWarehouseAccess,
} from "../@utils/warehouse-scope.util";
import { DashboardFilterDto } from "./dto";

const OPEN_INBOUND = [
  NSInbound.EInboundStatus.PLANNED,
  NSInbound.EInboundStatus.RECEIVING,
  NSInbound.EInboundStatus.RECEIVED,
  NSInbound.EInboundStatus.PUTAWAY,
];

const OPEN_OUTBOUND = [
  NSOutbound.EOutboundStatus.PENDING,
  NSOutbound.EOutboundStatus.ALLOCATED,
  NSOutbound.EOutboundStatus.PICKED,
  NSOutbound.EOutboundStatus.PACKED,
];

/** Read-only dashboard KPIs (soft CQRS — no writes). */
@Injectable()
export class DashboardService {
  constructor(
    @InjectRepo(InboundRepo) private readonly inboundRepo: InboundRepo,
    @InjectRepo(OutboundRepo) private readonly outboundRepo: OutboundRepo,
    @InjectRepo(InventoryRepo) private readonly inventoryRepo: InventoryRepo,
  ) {}

  async getOverview(filters: DashboardFilterDto) {
    const tenantId = clientSessionContext.tenantId;
    if (filters.warehouseId) {
      assertWarehouseAccess(filters.warehouseId);
    }

    const [openInboundCount, openOutboundCount, stockByWarehouse] =
      await Promise.all([
        this.countOpenInbound(tenantId, filters.warehouseId),
        this.countOpenOutbound(tenantId, filters.warehouseId),
        this.stockByWarehouse(tenantId, filters.warehouseId),
      ]);

    return {
      openInboundCount,
      openOutboundCount,
      stockByWarehouse,
    };
  }

  private async countOpenInbound(
    tenantId: string,
    warehouseId?: string,
  ): Promise<number> {
    const where: Record<string, unknown> = {
      tenantId,
      status: In(OPEN_INBOUND),
    };
    if (warehouseId) where.warehouseId = warehouseId;
    else applyWarehouseScopeToWhere(where);

    return this.inboundRepo.count({ where });
  }

  private async countOpenOutbound(
    tenantId: string,
    warehouseId?: string,
  ): Promise<number> {
    const where: Record<string, unknown> = {
      tenantId,
      status: In(OPEN_OUTBOUND),
    };
    if (warehouseId) where.warehouseId = warehouseId;
    else applyWarehouseScopeToWhere(where);

    return this.outboundRepo.count({ where });
  }

  /** One aggregated query: SUM(qty) per warehouse (no N+1). */
  private async stockByWarehouse(tenantId: string, warehouseId?: string) {
    const qb = this.inventoryRepo
      .createQueryBuilder("inv")
      .innerJoin("warehouses", "wh", "wh.id = inv.warehouseId")
      .select("inv.warehouseId", "warehouseId")
      .addSelect("wh.code", "warehouseCode")
      .addSelect("wh.name", "warehouseName")
      .addSelect("COALESCE(SUM(inv.quantity), 0)", "totalQuantity")
      .addSelect("COUNT(inv.id)", "balanceCount")
      .where("inv.tenantId = :tenantId", { tenantId })
      .groupBy("inv.warehouseId")
      .addGroupBy("wh.code")
      .addGroupBy("wh.name")
      .orderBy("wh.code", "ASC");

    if (warehouseId) {
      qb.andWhere("inv.warehouseId = :warehouseId", { warehouseId });
    } else {
      applyWarehouseScopeToQueryBuilder(qb, "inv");
    }

    const rows = await qb.getRawMany<{
      warehouseId: string;
      warehouseCode: string;
      warehouseName: string;
      totalQuantity: string;
      balanceCount: string;
    }>();

    return rows.map((row) => ({
      warehouseId: row.warehouseId,
      warehouseCode: row.warehouseCode,
      warehouseName: row.warehouseName,
      totalQuantity: Number(row.totalQuantity),
      balanceCount: Number(row.balanceCount),
    }));
  }
}
