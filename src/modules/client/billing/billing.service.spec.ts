import { Test, TestingModule } from "@nestjs/testing";
import { BusinessException } from "~/@systems/exceptions";
import { NSBilling, NSInventory } from "~/common/enums";
import {
  BillingEventRepo,
  ContractRepo,
  CustomerRepo,
  InventoryRepo,
  InvoiceRepo,
  PaymentRepo,
  StorageSnapshotRepo,
  WarehouseRepo,
} from "~/domains/primary";
import { BillingService } from "./billing.service";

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

jest.mock("../@utils/warehouse-scope.util", () => ({
  applyWarehouseScopeToWhere: jest.fn(),
  assertWarehouseAccess: jest.fn(),
}));

describe("BillingService", () => {
  let service: BillingService;
  let contractRepo: Record<string, jest.Mock>;
  let billingEventRepo: Record<string, jest.Mock>;
  let invoiceRepo: Record<string, jest.Mock>;
  let paymentRepo: Record<string, jest.Mock>;
  let inventoryRepo: Record<string, jest.Mock>;
  let storageSnapshotRepo: Record<string, jest.Mock>;

  const contract = {
    id: "ctr-1",
    tenantId: "tenant-1",
    contractNumber: "CTR-1",
    customerId: "cus-1",
    warehouseId: "wh-1",
    status: NSBilling.EContractStatus.ACTIVE,
    storageRatePerUnit: 1000,
    handlingRatePerUnit: 500,
    currency: "VND",
    effectiveFrom: "2026-01-01",
  };

  beforeEach(async () => {
    contractRepo = {
      find: jest.fn(),
      findOne: jest.fn(),
      findPagination: jest.fn(),
      save: jest.fn(async (row) => ({ id: row.id ?? "ctr-1", ...row })),
      create: jest.fn((row) => ({ ...row })),
    };
    billingEventRepo = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(null),
      findPagination: jest.fn(),
      save: jest.fn(async (row) => ({ id: row.id ?? "evt-1", ...row })),
      create: jest.fn((row) => ({ ...row })),
    };
    invoiceRepo = {
      findOne: jest.fn(),
      findPagination: jest.fn(),
      save: jest.fn(async (row) => ({ id: row.id ?? "inv-1", ...row })),
      create: jest.fn((row) => ({ ...row })),
    };
    paymentRepo = {
      find: jest.fn().mockResolvedValue([]),
      save: jest.fn(async (row) => ({ id: row.id ?? "pay-1", ...row })),
      create: jest.fn((row) => ({ ...row })),
    };
    inventoryRepo = { find: jest.fn().mockResolvedValue([]) };
    storageSnapshotRepo = {
      findOne: jest.fn().mockResolvedValue(null),
      save: jest.fn(async (row) => ({ id: row.id ?? "snap-1", ...row })),
      create: jest.fn((row) => ({ ...row })),
      createQueryBuilder: jest.fn(() => ({
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getRawMany: jest.fn().mockResolvedValue([
          { snapshotDate: "2026-08-24", dailyQty: "10" },
          { snapshotDate: "2026-08-25", dailyQty: "20" },
        ]),
      })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BillingService,
        { provide: ContractRepo, useValue: contractRepo },
        { provide: BillingEventRepo, useValue: billingEventRepo },
        { provide: InvoiceRepo, useValue: invoiceRepo },
        { provide: PaymentRepo, useValue: paymentRepo },
        {
          provide: CustomerRepo,
          useValue: { findOne: jest.fn().mockResolvedValue({ id: "cus-1" }) },
        },
        {
          provide: WarehouseRepo,
          useValue: { findOne: jest.fn().mockResolvedValue({ id: "wh-1" }) },
        },
        { provide: InventoryRepo, useValue: inventoryRepo },
        { provide: StorageSnapshotRepo, useValue: storageSnapshotRepo },
      ],
    }).compile();

    service = module.get(BillingService);
  });

  describe("createContract", () => {
    it("rejects duplicate active contract for customer+warehouse", async () => {
      contractRepo.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(contract);

      await expect(
        service.createContract({
          contractNumber: "CTR-2",
          customerId: "cus-1",
          warehouseId: "wh-1",
          storageRatePerUnit: 1000,
          handlingRatePerUnit: 500,
          effectiveFrom: "2026-01-01",
        }),
      ).rejects.toBeInstanceOf(BusinessException);
    });
  });

  describe("runSystemStorageSnapshots", () => {
    it("creates STORAGE_SNAPSHOT events from GOOD inventory qty", async () => {
      contractRepo.find.mockResolvedValue([contract]);
      inventoryRepo.find.mockResolvedValue([
        {
          productId: "prod-1",
          quantity: 10,
          inventoryStatus: NSInventory.EStatus.GOOD,
        },
        {
          productId: "prod-2",
          quantity: 5,
          inventoryStatus: NSInventory.EStatus.GOOD,
        },
      ]);

      const result = await service.runSystemStorageSnapshots();

      expect(result.count).toBe(1);
      expect(billingEventRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: NSBilling.EBillingEventType.STORAGE_SNAPSHOT,
          quantity: 15,
          unitAmount: 1000,
          amount: 15000,
          contractId: "ctr-1",
        }),
      );
      expect(storageSnapshotRepo.save).toHaveBeenCalledTimes(2);
      expect(storageSnapshotRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          customerId: "cus-1",
          warehouseId: "wh-1",
          productId: "prod-1",
          quantity: 10,
        }),
      );
    });

    it("skips snapshot when warehouse has multiple ACTIVE contracts", async () => {
      const other = { ...contract, id: "ctr-2", customerId: "cus-2" };
      contractRepo.find.mockResolvedValue([contract, other]);

      const result = await service.runSystemStorageSnapshots();

      expect(result.count).toBe(0);
      expect(billingEventRepo.save).not.toHaveBeenCalled();
    });

    it("skips snapshot when already taken for UTC day", async () => {
      contractRepo.find.mockResolvedValue([contract]);
      billingEventRepo.findOne.mockResolvedValue({ id: "evt-existing" });

      const result = await service.runSystemStorageSnapshots();

      expect(result.count).toBe(0);
      expect(billingEventRepo.save).not.toHaveBeenCalled();
    });
  });

  describe("getAverageDailyStorage", () => {
    it("returns mean of daily totals from product snapshots", async () => {
      contractRepo.findOne.mockResolvedValue(contract);

      const result = await service.getAverageDailyStorage("ctr-1", 30);

      expect(result.averageDailyStorage).toBe(15);
      expect(result.snapshotDays).toBe(2);
      expect(result.totalQuantity).toBe(30);
    });
  });

  describe("generateInvoice", () => {
    it("aggregates uninvoiced events and marks them invoiced", async () => {
      contractRepo.findOne.mockResolvedValue(contract);
      const events = [
        {
          id: "e1",
          amount: 10000,
          invoiceId: null,
          occurredAt: new Date("2026-08-10"),
        },
        {
          id: "e2",
          amount: 5000,
          invoiceId: null,
          occurredAt: new Date("2026-08-12"),
        },
      ];
      billingEventRepo.find
        .mockResolvedValueOnce(events)
        .mockResolvedValueOnce(events);
      invoiceRepo.findOne.mockResolvedValue({
        id: "inv-1",
        warehouseId: "wh-1",
        total: 15000,
        status: NSBilling.EInvoiceStatus.ISSUED,
      });

      const invoice = await service.generateInvoice({
        contractId: "ctr-1",
        periodStart: "2026-08-01",
        periodEnd: "2026-08-31",
      });

      expect(invoiceRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          subtotal: 15000,
          total: 15000,
          status: NSBilling.EInvoiceStatus.ISSUED,
        }),
      );
      expect(events.every((e) => e.invoiceId === "inv-1")).toBe(true);
      expect(invoice).toEqual(
        expect.objectContaining({ id: "inv-1", events }),
      );
    });
  });

  describe("createPayment", () => {
    it("marks invoice PAID when cumulative payments cover total", async () => {
      invoiceRepo.findOne.mockResolvedValue({
        id: "inv-1",
        warehouseId: "wh-1",
        total: 15000,
        status: NSBilling.EInvoiceStatus.ISSUED,
      });
      paymentRepo.find.mockResolvedValue([{ amount: 15000 }]);

      await service.createPayment({
        invoiceId: "inv-1",
        amount: 15000,
      });

      expect(invoiceRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          status: NSBilling.EInvoiceStatus.PAID,
        }),
      );
    });
  });
});
