import { Test, TestingModule } from "@nestjs/testing";
import { BusinessException } from "~/@systems/exceptions";
import { NSInventory } from "~/common/enums";
import {
  InventoryAllocationRepo,
  InventoryRepo,
  InventoryTransactionRepo,
  LocationRepo,
  LpnRepo,
  ProductRepo,
} from "~/domains/primary";
import { StorageContract } from "~/modules/@share/contracts/storage.contract";
import { ExcelStreamingExportService } from "~/modules/@share/services/excel-streaming-export.service";
import { PagedExportRunnerService } from "~/modules/@share/services/paged-export-runner.service";
import { InventoryService } from "./inventory.service";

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

describe("InventoryService", () => {
  let service: InventoryService;
  let inventoryRepo: {
    findOne: jest.Mock;
    save: jest.Mock;
    create: jest.Mock;
    findPagination: jest.Mock;
    count: jest.Mock;
    find: jest.Mock;
    remove: jest.Mock;
  };
  let txnRepo: { save: jest.Mock; create: jest.Mock };
  let allocationRepo: { find: jest.Mock };
  let productRepo: { findOne: jest.Mock };
  let locationRepo: { findOne: jest.Mock };
  let lpnRepo: { findOne: jest.Mock };

  const locationA = {
    id: "loc-a",
    tenantId: "tenant-1",
    warehouseId: "wh-1",
  };
  const locationB = {
    id: "loc-b",
    tenantId: "tenant-1",
    warehouseId: "wh-1",
  };
  const product = { id: "prod-1", tenantId: "tenant-1" };

  beforeEach(async () => {
    inventoryRepo = {
      findOne: jest.fn(),
      save: jest.fn(async (row) => ({ id: row.id ?? "inv-1", ...row })),
      create: jest.fn((row) => ({ ...row })),
      findPagination: jest.fn(),
      count: jest.fn(),
      find: jest.fn(),
      remove: jest.fn(async (row) => row),
    };
    txnRepo = {
      save: jest.fn(async (row) => row),
      create: jest.fn((row) => row),
    };
    allocationRepo = { find: jest.fn().mockResolvedValue([]) };
    productRepo = { findOne: jest.fn().mockResolvedValue(product) };
    locationRepo = {
      findOne: jest.fn(async ({ where }) => {
        if (where.id === "loc-a") return locationA;
        if (where.id === "loc-b") return locationB;
        return null;
      }),
    };
    lpnRepo = { findOne: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InventoryService,
        { provide: InventoryRepo, useValue: inventoryRepo },
        { provide: InventoryTransactionRepo, useValue: txnRepo },
        { provide: InventoryAllocationRepo, useValue: allocationRepo },
        { provide: ProductRepo, useValue: productRepo },
        { provide: LocationRepo, useValue: locationRepo },
        { provide: LpnRepo, useValue: lpnRepo },
        {
          provide: StorageContract,
          useValue: {
            upload: jest.fn().mockResolvedValue({ key: "k", fileUrl: "u" }),
            uploadStream: jest.fn().mockResolvedValue({ key: "k", fileUrl: "u" }),
            getSignedUrl: jest.fn().mockResolvedValue("http://mock/signed"),
          },
        },
        {
          provide: ExcelStreamingExportService,
          useValue: { createAndUpload: jest.fn() },
        },
        {
          provide: PagedExportRunnerService,
          useValue: { run: jest.fn() },
        },
      ],
    }).compile();

    service = module.get(InventoryService);
  });

  describe("adjust", () => {
    it("rejects resulting negative quantity", async () => {
      inventoryRepo.findOne.mockResolvedValue({
        id: "inv-1",
        tenantId: "tenant-1",
        warehouseId: "wh-1",
        productId: "prod-1",
        locationId: "loc-a",
        quantity: 2,
        inventoryStatus: NSInventory.EStatus.GOOD,
        lpnId: null,
      });

      await expect(
        service.adjust({ inventoryId: "inv-1", delta: -5 }),
      ).rejects.toBeInstanceOf(BusinessException);

      expect(txnRepo.save).not.toHaveBeenCalled();
    });

    it("applies positive delta and writes ADJUSTMENT ledger", async () => {
      inventoryRepo.findOne
        .mockResolvedValueOnce(null) // findBalance
        .mockResolvedValueOnce(null);
      inventoryRepo.save.mockImplementation(async (row) => ({
        id: "inv-new",
        ...row,
      }));

      const result = await service.adjust({
        productId: "prod-1",
        locationId: "loc-a",
        delta: 10,
      });

      expect(result.quantity).toBe(10);
      expect(txnRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          transactionType: NSInventory.ETransactionType.ADJUSTMENT,
          quantity: 10,
          beforeQty: 0,
          afterQty: 10,
        }),
      );
    });
  });

  describe("move", () => {
    it("rejects over-available quantity", async () => {
      inventoryRepo.findOne.mockResolvedValue({
        id: "inv-1",
        tenantId: "tenant-1",
        warehouseId: "wh-1",
        productId: "prod-1",
        locationId: "loc-a",
        quantity: 3,
        inventoryStatus: NSInventory.EStatus.GOOD,
        lpnId: null,
        batchNumber: null,
        expiryDate: null,
      });

      await expect(
        service.move({
          inventoryId: "inv-1",
          toLocationId: "loc-b",
          quantity: 5,
        }),
      ).rejects.toBeInstanceOf(BusinessException);
    });

    it("rejects move that would dip into ALLOCATED qty", async () => {
      inventoryRepo.findOne.mockResolvedValue({
        id: "inv-1",
        tenantId: "tenant-1",
        warehouseId: "wh-1",
        productId: "prod-1",
        locationId: "loc-a",
        quantity: 10,
        inventoryStatus: NSInventory.EStatus.GOOD,
        lpnId: null,
        batchNumber: null,
        expiryDate: null,
      });
      allocationRepo.find.mockResolvedValue([{ quantity: 8 }]);

      await expect(
        service.move({
          inventoryId: "inv-1",
          toLocationId: "loc-b",
          quantity: 5,
        }),
      ).rejects.toBeInstanceOf(BusinessException);
    });

    it("consumeReserved allows moving allocated qty (pick)", async () => {
      const source = {
        id: "inv-1",
        tenantId: "tenant-1",
        warehouseId: "wh-1",
        productId: "prod-1",
        locationId: "loc-a",
        quantity: 10,
        inventoryStatus: NSInventory.EStatus.GOOD,
        lpnId: null,
        batchNumber: null,
        expiryDate: null,
      };
      inventoryRepo.findOne
        .mockResolvedValueOnce(source)
        .mockResolvedValueOnce(null);
      allocationRepo.find.mockResolvedValue([{ quantity: 8 }]);
      inventoryRepo.save.mockImplementation(async (row) => ({
        id: row.id ?? "inv-2",
        ...row,
      }));

      await service.move(
        {
          inventoryId: "inv-1",
          toLocationId: "loc-b",
          quantity: 8,
        },
        { consumeReserved: true },
      );

      expect(txnRepo.save).toHaveBeenCalled();
    });

    it("writes MOVEMENT ledger with from/to locations", async () => {
      const source = {
        id: "inv-1",
        tenantId: "tenant-1",
        warehouseId: "wh-1",
        productId: "prod-1",
        locationId: "loc-a",
        quantity: 10,
        inventoryStatus: NSInventory.EStatus.GOOD,
        lpnId: null,
        batchNumber: null,
        expiryDate: null,
      };

      inventoryRepo.findOne
        .mockResolvedValueOnce(source) // detail
        .mockResolvedValueOnce(null); // findBalance target

      inventoryRepo.save.mockImplementation(async (row) => ({
        id: row.id ?? "inv-2",
        ...row,
      }));

      await service.move({
        inventoryId: "inv-1",
        toLocationId: "loc-b",
        quantity: 4,
      });

      const movementCalls = txnRepo.save.mock.calls.map((c) => c[0]);
      expect(movementCalls).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            transactionType: NSInventory.ETransactionType.MOVEMENT,
            quantity: -4,
            fromLocationId: "loc-a",
            toLocationId: "loc-b",
          }),
          expect.objectContaining({
            transactionType: NSInventory.ETransactionType.MOVEMENT,
            quantity: 4,
            fromLocationId: "loc-a",
            toLocationId: "loc-b",
          }),
        ]),
      );
    });
  });

  describe("hold/release", () => {
    it("hold changes status without qty change", async () => {
      inventoryRepo.findOne.mockResolvedValue({
        id: "inv-1",
        tenantId: "tenant-1",
        warehouseId: "wh-1",
        productId: "prod-1",
        locationId: "loc-a",
        quantity: 7,
        inventoryStatus: NSInventory.EStatus.GOOD,
        lpnId: null,
      });

      const saved = await service.hold({ inventoryId: "inv-1" });
      expect(saved.inventoryStatus).toBe(NSInventory.EStatus.QA_HOLD);
      expect(saved.quantity).toBe(7);
      expect(txnRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          transactionType: NSInventory.ETransactionType.HOLD,
          quantity: 0,
          beforeQty: 7,
          afterQty: 7,
        }),
      );
    });

    it("blocks hold when entire qty is ALLOCATED", async () => {
      inventoryRepo.findOne.mockResolvedValue({
        id: "inv-1",
        tenantId: "tenant-1",
        warehouseId: "wh-1",
        productId: "prod-1",
        locationId: "loc-a",
        quantity: 7,
        inventoryStatus: NSInventory.EStatus.GOOD,
        lpnId: null,
      });
      allocationRepo.find.mockResolvedValue([{ quantity: 7 }]);

      await expect(
        service.hold({ inventoryId: "inv-1" }),
      ).rejects.toBeInstanceOf(BusinessException);
    });

    it("splits unreserved qty onto a hold grain", async () => {
      inventoryRepo.findOne
        .mockResolvedValueOnce({
          id: "inv-1",
          tenantId: "tenant-1",
          warehouseId: "wh-1",
          productId: "prod-1",
          locationId: "loc-a",
          quantity: 10,
          inventoryStatus: NSInventory.EStatus.GOOD,
          lpnId: null,
          containerId: null,
          batchNumber: null,
          expiryDate: null,
        })
        .mockResolvedValueOnce(null);
      allocationRepo.find.mockResolvedValue([{ quantity: 4 }]);
      inventoryRepo.save.mockImplementation(async (row) => ({
        id: row.id ?? "inv-hold",
        ...row,
      }));

      const saved = await service.hold({ inventoryId: "inv-1" });

      expect(saved.inventoryStatus).toBe(NSInventory.EStatus.QA_HOLD);
      expect(saved.quantity).toBe(6);
      expect(txnRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          transactionType: NSInventory.ETransactionType.HOLD,
          quantity: 6,
        }),
      );
    });
  });

  describe("exportExcel", () => {
    it("uses in-memory export when totalCount <= 500", async () => {
      inventoryRepo.count = jest.fn().mockResolvedValue(10);
      inventoryRepo.find = jest.fn().mockResolvedValue([
        {
          id: "inv-1",
          quantity: 50,
          inventoryStatus: NSInventory.EStatus.GOOD,
          batchNumber: "BATCH-1",
          expiryDate: "2026-12-31",
          warehouse: { name: "Main Warehouse", code: "WH-01" },
          product: { sku: "SKU-01", name: "Product A", baseUom: { name: "Cái" } },
          location: { code: "A-01-01" },
          lpn: { lpnNumber: "LPN-001" },
          updatedDate: new Date(),
        },
      ]);

      const res = await service.exportExcel({} as any);

      expect(inventoryRepo.count).toHaveBeenCalled();
      expect(inventoryRepo.find).toHaveBeenCalled();
      expect(res).toEqual({ fileUrl: "http://mock/signed" });
    });

    it("uses streaming export when totalCount > 500", async () => {
      inventoryRepo.count = jest.fn().mockResolvedValue(1500);
      const streamingService = (service as any).streamingExportService;
      streamingService.createAndUpload.mockResolvedValue({
        fileUrl: "http://mock/streaming-signed",
      });

      const res = await service.exportExcel({} as any);

      expect(streamingService.createAndUpload).toHaveBeenCalledWith(
        expect.objectContaining({
          sheetName: "TonKho",
          filePrefix: "inventory_export",
        }),
      );
      expect(res).toEqual({ fileUrl: "http://mock/streaming-signed" });
    });
  });
});

