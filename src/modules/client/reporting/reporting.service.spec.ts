import { Test, TestingModule } from "@nestjs/testing";
import { BillingEventRepo, InventoryRepo } from "~/domains/primary";
import { ReportingService } from "./reporting.service";

jest.mock("../client-session.context", () => ({
  clientSessionContext: {
    tenantId: "tenant-1",
    hasWarehouseScope: false,
    warehouseIds: [],
  },
}));

jest.mock("../@utils/warehouse-scope.util", () => ({
  applyWarehouseScopeToQueryBuilder: jest.fn(),
  assertWarehouseAccess: jest.fn(),
}));

function mockQb(rows: Record<string, string>[]) {
  return {
    innerJoin: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    addGroupBy: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    getRawMany: jest.fn().mockResolvedValue(rows),
  };
}

describe("ReportingService", () => {
  let service: ReportingService;
  let inventoryRepo: { createQueryBuilder: jest.Mock };
  let billingEventRepo: { createQueryBuilder: jest.Mock };

  beforeEach(async () => {
    inventoryRepo = { createQueryBuilder: jest.fn() };
    billingEventRepo = { createQueryBuilder: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportingService,
        { provide: InventoryRepo, useValue: inventoryRepo },
        { provide: BillingEventRepo, useValue: billingEventRepo },
      ],
    }).compile();

    service = module.get(ReportingService);
  });

  it("aggregates inventory by product in one query", async () => {
    inventoryRepo.createQueryBuilder.mockReturnValue(
      mockQb([
        {
          productId: "p1",
          sku: "SKU-1",
          productName: "Item",
          warehouseId: "wh-1",
          totalQuantity: "10",
          balanceCount: "2",
        },
      ]),
    );

    const rows = await service.inventoryByProduct({});
    expect(rows[0]).toEqual(
      expect.objectContaining({ sku: "SKU-1", totalQuantity: 10 }),
    );
  });

  it("aggregates inventory by location in one query", async () => {
    inventoryRepo.createQueryBuilder.mockReturnValue(
      mockQb([
        {
          locationId: "loc-1",
          locationCode: "A-01",
          locationName: "Bin",
          locationType: "STORAGE",
          warehouseId: "wh-1",
          totalQuantity: "8",
          productCount: "3",
        },
      ]),
    );

    const rows = await service.inventoryByLocation({ warehouseId: "wh-1" });
    expect(rows[0].productCount).toBe(3);
  });

  it("aggregates billing by customer with uninvoiced split", async () => {
    billingEventRepo.createQueryBuilder.mockReturnValue(
      mockQb([
        {
          customerId: "c1",
          customerCode: "CUS-1",
          customerName: "Acme",
          eventCount: "4",
          totalAmount: "20000",
          uninvoicedAmount: "5000",
        },
      ]),
    );

    const rows = await service.billingByCustomer({
      periodStart: "2026-08-01",
      periodEnd: "2026-08-31",
    });
    expect(rows[0]).toEqual(
      expect.objectContaining({
        totalAmount: 20000,
        uninvoicedAmount: 5000,
      }),
    );
  });
});
