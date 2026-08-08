import { Test, TestingModule } from "@nestjs/testing";
import { InboundRepo, InventoryRepo, OutboundRepo } from "~/domains/primary";
import { DashboardService } from "./dashboard.service";

jest.mock("../client-session.context", () => ({
  clientSessionContext: {
    tenantId: "tenant-1",
    hasWarehouseScope: false,
    warehouseIds: [],
  },
}));

jest.mock("../@utils/warehouse-scope.util", () => ({
  applyWarehouseScopeToWhere: jest.fn(),
  applyWarehouseScopeToQueryBuilder: jest.fn(),
  assertWarehouseAccess: jest.fn(),
}));

describe("DashboardService", () => {
  let service: DashboardService;
  let inboundRepo: { count: jest.Mock };
  let outboundRepo: { count: jest.Mock };
  let inventoryRepo: { createQueryBuilder: jest.Mock };

  beforeEach(async () => {
    inboundRepo = { count: jest.fn().mockResolvedValue(3) };
    outboundRepo = { count: jest.fn().mockResolvedValue(5) };

    const qb = {
      innerJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      addGroupBy: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue([
        {
          warehouseId: "wh-1",
          warehouseCode: "WH-01",
          warehouseName: "Main",
          totalQuantity: "42",
          balanceCount: "7",
        },
      ]),
    };
    inventoryRepo = { createQueryBuilder: jest.fn().mockReturnValue(qb) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DashboardService,
        { provide: InboundRepo, useValue: inboundRepo },
        { provide: OutboundRepo, useValue: outboundRepo },
        { provide: InventoryRepo, useValue: inventoryRepo },
      ],
    }).compile();

    service = module.get(DashboardService);
  });

  it("returns open order counts and stock by warehouse", async () => {
    const result = await service.getOverview({});

    expect(result.openInboundCount).toBe(3);
    expect(result.openOutboundCount).toBe(5);
    expect(result.stockByWarehouse).toEqual([
      {
        warehouseId: "wh-1",
        warehouseCode: "WH-01",
        warehouseName: "Main",
        totalQuantity: 42,
        balanceCount: 7,
      },
    ]);
    expect(inventoryRepo.createQueryBuilder).toHaveBeenCalledWith("inv");
  });
});
