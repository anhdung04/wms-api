import { Test, TestingModule } from "@nestjs/testing";
import { BusinessException } from "~/@systems/exceptions";
import { NSCycleCount } from "~/common/enums";
import {
  CycleCountDetailRepo,
  CycleCountSessionRepo,
  InventoryRepo,
  LocationRepo,
  ProductRepo,
  WarehouseRepo,
} from "~/domains/primary";
import { InventoryService } from "../inventory/inventory.service";
import { NumberingConfigService } from "../numbering-config/numbering-config.service";
import { CycleCountService } from "./cycle-count.service";

jest.mock("typeorm-transactional", () => ({
  Transactional: () => () => undefined,
}));

jest.mock("../client-session.context", () => ({
  clientSessionContext: {
    tenantId: "tenant-1",
    hasWarehouseScope: false,
    warehouseIds: [],
  },
}));

describe("CycleCountService", () => {
  let service: CycleCountService;
  let sessionRepo: Record<string, jest.Mock>;
  let detailRepo: Record<string, jest.Mock>;
  let inventoryRepo: Record<string, jest.Mock>;
  let inventoryService: { adjust: jest.Mock };
  let numberingConfigService: { nextReference: jest.Mock };

  const sessionDraft = {
    id: "cc-1",
    tenantId: "tenant-1",
    warehouseId: "wh-1",
    code: "CC-0001",
    name: "Aisle A",
    status: NSCycleCount.ESessionStatus.DRAFT,
    details: [] as any[],
  };

  beforeEach(async () => {
    sessionRepo = {
      findOne: jest.fn(),
      findPagination: jest.fn(),
      save: jest.fn(async (row) => ({ id: row.id ?? "cc-1", ...row })),
      create: jest.fn((row) => ({ ...row })),
    };
    detailRepo = {
      findOne: jest.fn().mockResolvedValue(null),
      save: jest.fn(async (row) => ({ id: row.id ?? "det-1", ...row })),
      create: jest.fn((row) => ({ ...row })),
    };
    inventoryRepo = {
      findOne: jest.fn(),
    };
    inventoryService = {
      adjust: jest.fn(async () => ({ id: "inv-1" })),
    };
    numberingConfigService = {
      nextReference: jest.fn().mockResolvedValue("CC-0001"),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CycleCountService,
        { provide: CycleCountSessionRepo, useValue: sessionRepo },
        { provide: CycleCountDetailRepo, useValue: detailRepo },
        { provide: InventoryRepo, useValue: inventoryRepo },
        { provide: LocationRepo, useValue: { findOne: jest.fn() } },
        { provide: ProductRepo, useValue: { findOne: jest.fn() } },
        {
          provide: WarehouseRepo,
          useValue: {
            findOne: jest.fn().mockResolvedValue({ id: "wh-1" }),
          },
        },
        { provide: InventoryService, useValue: inventoryService },
        { provide: NumberingConfigService, useValue: numberingConfigService },
      ],
    }).compile();

    service = module.get(CycleCountService);
  });

  it("creates a DRAFT session with numbering code", async () => {
    sessionRepo.findOne.mockResolvedValue({
      ...sessionDraft,
      details: [],
    });

    const result = await service.create({
      warehouseId: "wh-1",
      name: "Aisle A",
    });

    expect(numberingConfigService.nextReference).toHaveBeenCalled();
    expect(sessionRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        status: NSCycleCount.ESessionStatus.DRAFT,
        code: "CC-0001",
      }),
    );
    expect(result.id).toBe("cc-1");
  });

  it("applies variance via InventoryService.adjust on complete", async () => {
    const varianceLine = {
      id: "det-1",
      inventoryId: "inv-1",
      locationId: "loc-1",
      productId: "prod-1",
      systemQuantity: 10,
      countedQuantity: 8,
      varianceQuantity: -2,
      status: NSCycleCount.EDetailStatus.VARIANCE,
    };

    sessionRepo.findOne
      .mockResolvedValueOnce({
        ...sessionDraft,
        status: NSCycleCount.ESessionStatus.IN_PROGRESS,
        details: [varianceLine],
      })
      .mockResolvedValueOnce({
        ...sessionDraft,
        status: NSCycleCount.ESessionStatus.COMPLETED,
        details: [varianceLine],
      });

    await service.complete("cc-1");

    expect(inventoryService.adjust).toHaveBeenCalledWith(
      expect.objectContaining({
        inventoryId: "inv-1",
        delta: -2,
      }),
    );
    expect(sessionRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        status: NSCycleCount.ESessionStatus.COMPLETED,
      }),
    );
  });

  it("rejects complete when pending lines remain", async () => {
    sessionRepo.findOne.mockResolvedValue({
      ...sessionDraft,
      status: NSCycleCount.ESessionStatus.IN_PROGRESS,
      details: [
        {
          id: "det-1",
          status: NSCycleCount.EDetailStatus.PENDING,
          systemQuantity: 5,
          countedQuantity: 0,
        },
      ],
    });

    await expect(service.complete("cc-1")).rejects.toBeInstanceOf(
      BusinessException,
    );
    expect(inventoryService.adjust).not.toHaveBeenCalled();
  });

  it("submitLine marks VARIANCE when counted differs", async () => {
    sessionRepo.findOne
      .mockResolvedValueOnce({
        ...sessionDraft,
        status: NSCycleCount.ESessionStatus.IN_PROGRESS,
      })
      .mockResolvedValueOnce({
        ...sessionDraft,
        status: NSCycleCount.ESessionStatus.IN_PROGRESS,
        details: [],
      });
    detailRepo.findOne.mockResolvedValue({
      id: "det-1",
      sessionId: "cc-1",
      systemQuantity: 10,
      countedQuantity: 0,
      status: NSCycleCount.EDetailStatus.PENDING,
    });

    await service.submitLine("cc-1", {
      detailId: "det-1",
      countedQuantity: 12,
    });

    expect(detailRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        countedQuantity: 12,
        varianceQuantity: 2,
        status: NSCycleCount.EDetailStatus.VARIANCE,
      }),
    );
  });
});
