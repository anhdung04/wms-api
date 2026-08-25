import { Injectable } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { In } from "typeorm";
import { NSInbound, NSInventory, NSOutbound } from "~/common/enums";
import {
  InboundRepo,
  InventoryAllocationRepo,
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
  NSOutbound.EOutboundStatus.PARTIALLY_ALLOCATED,
  NSOutbound.EOutboundStatus.BACKORDER,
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
    @InjectRepo(InventoryAllocationRepo)
    private readonly allocationRepo: InventoryAllocationRepo,
  ) {}

  async getOverview(filters: DashboardFilterDto) {
    const tenantId = clientSessionContext.tenantId;
    if (filters.warehouseId) {
      assertWarehouseAccess(filters.warehouseId);
    }

    const [
      openInboundCount,
      openOutboundCount,
      outboundByStatus,
      stockByWarehouse,
    ] = await Promise.all([
      this.countOpenInbound(tenantId, filters.warehouseId),
      this.countOpenOutbound(tenantId, filters.warehouseId),
      this.outboundByStatus(tenantId, filters.warehouseId),
      this.stockByWarehouse(tenantId, filters.warehouseId),
    ]);

    return {
      openInboundCount,
      openOutboundCount,
      outboundByStatus,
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

  private async outboundByStatus(tenantId: string, warehouseId?: string) {
    const qb = this.outboundRepo
      .createQueryBuilder("o")
      .select("o.status", "status")
      .addSelect("COUNT(o.id)", "count")
      .where("o.tenantId = :tenantId", { tenantId })
      .andWhere("o.status IN (:...statuses)", { statuses: OPEN_OUTBOUND })
      .groupBy("o.status")
      .orderBy("o.status", "ASC");

    if (warehouseId) {
      qb.andWhere("o.warehouseId = :warehouseId", { warehouseId });
    } else {
      applyWarehouseScopeToQueryBuilder(qb, "o");
    }

    const rows = await qb.getRawMany<{ status: string; count: string }>();
    return rows.map((row) => ({
      status: row.status,
      count: Number(row.count),
    }));
  }

  /**
   * Stock KPIs per warehouse: GOOD / reserved / QA_HOLD / DAMAGED.
   * Reserved = SUM(ALLOCATED allocation qty) on GOOD balances.
   */
  private async stockByWarehouse(tenantId: string, warehouseId?: string) {
    const qb = this.inventoryRepo
      .createQueryBuilder("inv")
      .innerJoin("warehouses", "wh", "wh.id = inv.warehouseId")
      .select("inv.warehouseId", "warehouseId")
      .addSelect("wh.code", "warehouseCode")
      .addSelect("wh.name", "warehouseName")
      .addSelect(
        `COALESCE(SUM(CASE WHEN inv.inventoryStatus = :good THEN inv.quantity ELSE 0 END), 0)`,
        "goodQuantity",
      )
      .addSelect(
        `COALESCE(SUM(CASE WHEN inv.inventoryStatus = :hold THEN inv.quantity ELSE 0 END), 0)`,
        "holdQuantity",
      )
      .addSelect(
        `COALESCE(SUM(CASE WHEN inv.inventoryStatus = :damaged THEN inv.quantity ELSE 0 END), 0)`,
        "damagedQuantity",
      )
      .addSelect("COALESCE(SUM(inv.quantity), 0)", "totalQuantity")
      .addSelect("COUNT(inv.id)", "balanceCount")
      .where("inv.tenantId = :tenantId", { tenantId })
      .setParameters({
        good: NSInventory.EStatus.GOOD,
        hold: NSInventory.EStatus.QA_HOLD,
        damaged: NSInventory.EStatus.DAMAGED,
      })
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
      goodQuantity: string;
      holdQuantity: string;
      damagedQuantity: string;
      totalQuantity: string;
      balanceCount: string;
    }>();

    const reservedByWarehouse = await this.reservedByWarehouse(
      tenantId,
      warehouseId,
    );

    return rows.map((row) => {
      const goodQuantity = Number(row.goodQuantity);
      const reservedQuantity = reservedByWarehouse.get(row.warehouseId) ?? 0;
      return {
        warehouseId: row.warehouseId,
        warehouseCode: row.warehouseCode,
        warehouseName: row.warehouseName,
        goodQuantity,
        reservedQuantity,
        availableQuantity: Math.max(0, goodQuantity - reservedQuantity),
        holdQuantity: Number(row.holdQuantity),
        damagedQuantity: Number(row.damagedQuantity),
        totalQuantity: Number(row.totalQuantity),
        balanceCount: Number(row.balanceCount),
      };
    });
  }

  private async reservedByWarehouse(
    tenantId: string,
    warehouseId?: string,
  ): Promise<Map<string, number>> {
    const qb = this.allocationRepo
      .createQueryBuilder("alloc")
      .innerJoin("inventories", "inv", "inv.id = alloc.inventoryId")
      .select("inv.warehouseId", "warehouseId")
      .addSelect("COALESCE(SUM(alloc.quantity), 0)", "reservedQuantity")
      .where("alloc.tenantId = :tenantId", { tenantId })
      .andWhere("alloc.status = :status", {
        status: NSOutbound.EAllocationStatus.ALLOCATED,
      })
      .groupBy("inv.warehouseId");

    if (warehouseId) {
      qb.andWhere("inv.warehouseId = :warehouseId", { warehouseId });
    } else {
      applyWarehouseScopeToQueryBuilder(qb, "inv");
    }

    const rows = await qb.getRawMany<{
      warehouseId: string;
      reservedQuantity: string;
    }>();

    return new Map(
      rows.map((row) => [row.warehouseId, Number(row.reservedQuantity)]),
    );
  }
}
