import { Injectable } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { BusinessException } from "~/@systems/exceptions";
import { BillingEventRepo, InventoryRepo } from "~/domains/primary";
import { clientSessionContext } from "../client-session.context";
import {
  applyWarehouseScopeToQueryBuilder,
  assertWarehouseAccess,
} from "../@utils/warehouse-scope.util";
import { BillingReportFilterDto, InventoryReportFilterDto } from "./dto";

/** Read-only reporting queries (aggregations — no N+1 loops). */
@Injectable()
export class ReportingService {
  constructor(
    @InjectRepo(InventoryRepo) private readonly inventoryRepo: InventoryRepo,
    @InjectRepo(BillingEventRepo)
    private readonly billingEventRepo: BillingEventRepo,
  ) {}

  async inventoryByProduct(filters: InventoryReportFilterDto) {
    const tenantId = clientSessionContext.tenantId;
    if (filters.warehouseId) assertWarehouseAccess(filters.warehouseId);

    const qb = this.inventoryRepo
      .createQueryBuilder("inv")
      .innerJoin("products", "p", "p.id = inv.productId")
      .select("inv.productId", "productId")
      .addSelect("p.sku", "sku")
      .addSelect("p.name", "productName")
      .addSelect("inv.warehouseId", "warehouseId")
      .addSelect("COALESCE(SUM(inv.quantity), 0)", "totalQuantity")
      .addSelect("COUNT(inv.id)", "balanceCount")
      .where("inv.tenantId = :tenantId", { tenantId })
      .groupBy("inv.productId")
      .addGroupBy("p.sku")
      .addGroupBy("p.name")
      .addGroupBy("inv.warehouseId")
      .orderBy("p.sku", "ASC");

    if (filters.warehouseId) {
      qb.andWhere("inv.warehouseId = :warehouseId", {
        warehouseId: filters.warehouseId,
      });
    } else {
      applyWarehouseScopeToQueryBuilder(qb, "inv");
    }

    const rows = await qb.getRawMany<{
      productId: string;
      sku: string;
      productName: string;
      warehouseId: string;
      totalQuantity: string;
      balanceCount: string;
    }>();

    return rows.map((row) => ({
      productId: row.productId,
      sku: row.sku,
      productName: row.productName,
      warehouseId: row.warehouseId,
      totalQuantity: Number(row.totalQuantity),
      balanceCount: Number(row.balanceCount),
    }));
  }

  async inventoryByLocation(filters: InventoryReportFilterDto) {
    const tenantId = clientSessionContext.tenantId;
    if (filters.warehouseId) assertWarehouseAccess(filters.warehouseId);

    const qb = this.inventoryRepo
      .createQueryBuilder("inv")
      .innerJoin("locations", "loc", "loc.id = inv.locationId")
      .select("inv.locationId", "locationId")
      .addSelect("loc.code", "locationCode")
      .addSelect("loc.name", "locationName")
      .addSelect("loc.locationType", "locationType")
      .addSelect("inv.warehouseId", "warehouseId")
      .addSelect("COALESCE(SUM(inv.quantity), 0)", "totalQuantity")
      .addSelect("COUNT(DISTINCT inv.productId)", "productCount")
      .where("inv.tenantId = :tenantId", { tenantId })
      .groupBy("inv.locationId")
      .addGroupBy("loc.code")
      .addGroupBy("loc.name")
      .addGroupBy("loc.locationType")
      .addGroupBy("inv.warehouseId")
      .orderBy("loc.code", "ASC");

    if (filters.warehouseId) {
      qb.andWhere("inv.warehouseId = :warehouseId", {
        warehouseId: filters.warehouseId,
      });
    } else {
      applyWarehouseScopeToQueryBuilder(qb, "inv");
    }

    const rows = await qb.getRawMany<{
      locationId: string;
      locationCode: string;
      locationName: string;
      locationType: string;
      warehouseId: string;
      totalQuantity: string;
      productCount: string;
    }>();

    return rows.map((row) => ({
      locationId: row.locationId,
      locationCode: row.locationCode,
      locationName: row.locationName,
      locationType: row.locationType,
      warehouseId: row.warehouseId,
      totalQuantity: Number(row.totalQuantity),
      productCount: Number(row.productCount),
    }));
  }

  async billingByCustomer(filters: BillingReportFilterDto) {
    const tenantId = clientSessionContext.tenantId;
    if (filters.warehouseId) assertWarehouseAccess(filters.warehouseId);

    if (
      filters.periodStart &&
      filters.periodEnd &&
      filters.periodStart > filters.periodEnd
    ) {
      throw new BusinessException("periodStart must be <= periodEnd");
    }

    const qb = this.billingEventRepo
      .createQueryBuilder("be")
      .innerJoin("customers", "c", "c.id = be.customerId")
      .select("be.customerId", "customerId")
      .addSelect("c.code", "customerCode")
      .addSelect("c.name", "customerName")
      .addSelect("COUNT(be.id)", "eventCount")
      .addSelect("COALESCE(SUM(be.amount), 0)", "totalAmount")
      .addSelect(
        "COALESCE(SUM(CASE WHEN be.invoiceId IS NULL THEN be.amount ELSE 0 END), 0)",
        "uninvoicedAmount",
      )
      .where("be.tenantId = :tenantId", { tenantId })
      .groupBy("be.customerId")
      .addGroupBy("c.code")
      .addGroupBy("c.name")
      .orderBy("c.code", "ASC");

    if (filters.warehouseId) {
      qb.andWhere("be.warehouseId = :warehouseId", {
        warehouseId: filters.warehouseId,
      });
    } else {
      applyWarehouseScopeToQueryBuilder(qb, "be");
    }

    if (filters.customerId) {
      qb.andWhere("be.customerId = :customerId", {
        customerId: filters.customerId,
      });
    }

    if (filters.periodStart) {
      qb.andWhere("be.occurredAt >= :periodStart", {
        periodStart: new Date(`${filters.periodStart}T00:00:00.000Z`),
      });
    }
    if (filters.periodEnd) {
      qb.andWhere("be.occurredAt <= :periodEnd", {
        periodEnd: new Date(`${filters.periodEnd}T23:59:59.999Z`),
      });
    }

    const rows = await qb.getRawMany<{
      customerId: string;
      customerCode: string;
      customerName: string;
      eventCount: string;
      totalAmount: string;
      uninvoicedAmount: string;
    }>();

    return rows.map((row) => ({
      customerId: row.customerId,
      customerCode: row.customerCode,
      customerName: row.customerName,
      eventCount: Number(row.eventCount),
      totalAmount: Number(row.totalAmount),
      uninvoicedAmount: Number(row.uninvoicedAmount),
    }));
  }
}
