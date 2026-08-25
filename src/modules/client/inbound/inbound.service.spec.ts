import { EventEmitter2 } from "@nestjs/event-emitter";
import { OutboxService } from "~/modules/outbox/outbox.service";
import { Test, TestingModule } from "@nestjs/testing";
import { BusinessException } from "~/@systems/exceptions";
import { NSInbound, NSInventory, NSLocation, NSLpn } from "~/common/enums";
import {
  InboundItemRepo,
  InboundRepo,
  InventoryRepo,
  LocationRepo,
  LpnRepo,
  ProductRepo,
  PutawayTaskRepo,
  SupplierRepo,
  UomRepo,
  WarehouseRepo,
} from "~/domains/primary";
import { InventoryService } from "../inventory/inventory.service";
import { NumberingConfigService } from "../numbering-config/numbering-config.service";
import { InboundService } from "./inbound.service";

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

describe("InboundService", () => {
  let service: InboundService;
  let inboundRepo: Record<string, jest.Mock>;
  let inboundItemRepo: Record<string, jest.Mock>;
  let putawayTaskRepo: Record<string, jest.Mock>;
  let locationRepo: Record<string, jest.Mock>;
  let lpnRepo: Record<string, jest.Mock>;
  let inventoryRepo: Record<string, jest.Mock>;
  let inventoryService: {
    adjust: jest.Mock;
    move: jest.Mock;
    hold: jest.Mock;
  };
  let eventEmitter: { emit: jest.Mock };
  let outboxService: { enqueue: jest.Mock };
  let numberingConfigService: { nextReference: jest.Mock };

  const inboundBase = {
    id: "inb-1",
    tenantId: "tenant-1",
    warehouseId: "wh-1",
    referenceNumber: "ASN-1",
    status: NSInbound.EInboundStatus.PLANNED,
    items: [
      {
        id: "item-1",
        productId: "prod-1",
        uomId: "uom-1",
        plannedQuantity: 10,
        receivedQuantity: 0,
      },
    ],
  };

  beforeEach(async () => {
    inboundRepo = {
      findOne: jest.fn(),
      findPagination: jest.fn(),
      save: jest.fn(async (row) => ({ id: row.id ?? "inb-1", ...row })),
      create: jest.fn((row) => ({ ...row })),
    };
    inboundItemRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
      save: jest.fn(async (row) => row),
      create: jest.fn((row) => ({ ...row })),
    };
    putawayTaskRepo = {
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
      save: jest.fn(async (row) => row),
      create: jest.fn((row) => ({ ...row })),
      count: jest.fn().mockResolvedValue(0),
    };
    locationRepo = { findOne: jest.fn() };
    lpnRepo = {
      findOne: jest.fn(),
      save: jest.fn(async (row) => ({ id: row.id ?? "lpn-1", ...row })),
      create: jest.fn((row) => ({ ...row })),
    };
    inventoryRepo = { findOne: jest.fn() };
    inventoryService = {
      adjust: jest.fn().mockResolvedValue({ id: "inv-1" }),
      move: jest.fn().mockResolvedValue({}),
      hold: jest.fn().mockResolvedValue({}),
    };
    eventEmitter = { emit: jest.fn() };
    outboxService = { enqueue: jest.fn().mockResolvedValue({}) };
    numberingConfigService = {
      nextReference: jest.fn().mockResolvedValue("INB-0001"),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InboundService,
        { provide: InboundRepo, useValue: inboundRepo },
        { provide: InboundItemRepo, useValue: inboundItemRepo },
        { provide: PutawayTaskRepo, useValue: putawayTaskRepo },
        { provide: WarehouseRepo, useValue: { findOne: jest.fn() } },
        { provide: SupplierRepo, useValue: { findOne: jest.fn() } },
        { provide: ProductRepo, useValue: { findOne: jest.fn() } },
        { provide: UomRepo, useValue: { findOne: jest.fn() } },
        { provide: LocationRepo, useValue: locationRepo },
        { provide: LpnRepo, useValue: lpnRepo },
        { provide: InventoryRepo, useValue: inventoryRepo },
        { provide: InventoryService, useValue: inventoryService },
        { provide: NumberingConfigService, useValue: numberingConfigService },
        { provide: EventEmitter2, useValue: eventEmitter },
        { provide: OutboxService, useValue: outboxService },
      ],
    }).compile();

    service = module.get(InboundService);
  });

  describe("state machine", () => {
    it("rejects startReceiving when not PLANNED", async () => {
      inboundRepo.findOne.mockResolvedValue({
        ...inboundBase,
        status: NSInbound.EInboundStatus.RECEIVING,
      });

      await expect(service.startReceiving("inb-1")).rejects.toBeInstanceOf(
        BusinessException,
      );
    });

    it("rejects cancel after stock received", async () => {
      inboundRepo.findOne.mockResolvedValue({
        ...inboundBase,
        status: NSInbound.EInboundStatus.RECEIVING,
        items: [{ ...inboundBase.items[0], receivedQuantity: 2 }],
      });

      await expect(service.cancel("inb-1")).rejects.toBeInstanceOf(
        BusinessException,
      );
    });

    it("cancels PLANNED with zero received qty", async () => {
      inboundRepo.findOne.mockResolvedValue({
        ...inboundBase,
        status: NSInbound.EInboundStatus.PLANNED,
      });

      const result = await service.cancel("inb-1");
      expect(result.status).toBe(NSInbound.EInboundStatus.CANCELLED);
    });
  });

  describe("receiveLine", () => {
    it("adjusts staging stock and enqueues inbound.received when lines full", async () => {
      const receiving = {
        ...inboundBase,
        status: NSInbound.EInboundStatus.RECEIVING,
        items: [{ ...inboundBase.items[0], receivedQuantity: 0 }],
      };
      inboundRepo.findOne
        .mockResolvedValueOnce(receiving)
        .mockResolvedValueOnce({
          ...receiving,
          status: NSInbound.EInboundStatus.RECEIVED,
          items: [{ ...inboundBase.items[0], receivedQuantity: 10 }],
        });
      locationRepo.findOne.mockResolvedValue({
        id: "stg-1",
        warehouseId: "wh-1",
        locationType: NSLocation.ELocationType.STAGING,
        status: NSLocation.EStatus.ACTIVE,
      });
      lpnRepo.findOne.mockResolvedValue(null);
      inboundItemRepo.find.mockResolvedValue([
        { ...inboundBase.items[0], receivedQuantity: 10, plannedQuantity: 10 },
      ]);

      await service.receiveLine("inb-1", {
        inboundItemId: "item-1",
        quantity: 10,
        lpnNumber: "LPN-1",
      });

      expect(inventoryService.adjust).toHaveBeenCalledWith(
        expect.objectContaining({
          productId: "prod-1",
          locationId: "stg-1",
          delta: 10,
          inventoryStatus: NSInventory.EStatus.GOOD,
        }),
      );
      expect(outboxService.enqueue).toHaveBeenCalledWith(
        expect.objectContaining({
          eventName: "inbound.received",
          idempotencyKey: "inbound.received:inb-1",
          payload: expect.objectContaining({ inboundId: "inb-1" }),
        }),
      );
    });

    it("requires discrepancyNote when receiving over planned qty", async () => {
      inboundRepo.findOne.mockResolvedValue({
        ...inboundBase,
        status: NSInbound.EInboundStatus.RECEIVING,
        items: [{ ...inboundBase.items[0], receivedQuantity: 0, plannedQuantity: 10 }],
      });
      locationRepo.findOne.mockResolvedValue({
        id: "stg-1",
        warehouseId: "wh-1",
        locationType: NSLocation.ELocationType.STAGING,
        status: NSLocation.EStatus.ACTIVE,
      });
      lpnRepo.findOne.mockResolvedValue(null);

      await expect(
        service.receiveLine("inb-1", {
          inboundItemId: "item-1",
          quantity: 11,
          lpnNumber: "LPN-1",
        }),
      ).rejects.toBeInstanceOf(BusinessException);
    });

    it("accepts over-receive within tolerance when discrepancyNote provided", async () => {
      const receiving = {
        ...inboundBase,
        status: NSInbound.EInboundStatus.RECEIVING,
        items: [{ ...inboundBase.items[0], receivedQuantity: 0, plannedQuantity: 10 }],
      };
      inboundRepo.findOne
        .mockResolvedValueOnce(receiving)
        .mockResolvedValueOnce(receiving);
      locationRepo.findOne.mockResolvedValue({
        id: "stg-1",
        warehouseId: "wh-1",
        locationType: NSLocation.ELocationType.STAGING,
        status: NSLocation.EStatus.ACTIVE,
      });
      lpnRepo.findOne.mockResolvedValue(null);
      inboundItemRepo.find.mockResolvedValue([
        { ...inboundBase.items[0], receivedQuantity: 11, plannedQuantity: 10 },
      ]);

      await service.receiveLine("inb-1", {
        inboundItemId: "item-1",
        quantity: 11,
        lpnNumber: "LPN-1",
        discrepancyNote: "Supplier shipped extra unit",
      });

      expect(inboundItemRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          receivedQuantity: 11,
          discrepancyNote: "Supplier shipped extra unit",
        }),
      );
    });
  });

  describe("confirmPutaway", () => {
    it("moves stock to STORAGE and completes when no pending tasks", async () => {
      inboundRepo.findOne
        .mockResolvedValueOnce({
          ...inboundBase,
          status: NSInbound.EInboundStatus.RECEIVED,
        })
        .mockResolvedValueOnce({
          ...inboundBase,
          status: NSInbound.EInboundStatus.COMPLETED,
        });
      putawayTaskRepo.findOne.mockResolvedValue({
        id: "task-1",
        inboundId: "inb-1",
        inboundItemId: "item-1",
        lpnId: "lpn-1",
        fromLocationId: "stg-1",
        quantity: 10,
        status: NSInbound.EPutawayTaskStatus.PENDING,
        qcStatus: NSInbound.EQcStatus.PASSED,
      });
      locationRepo.findOne.mockResolvedValue({
        id: "sto-1",
        warehouseId: "wh-1",
        locationType: NSLocation.ELocationType.STORAGE,
      });
      inboundItemRepo.findOne.mockResolvedValue({
        id: "item-1",
        productId: "prod-1",
      });
      inventoryRepo.findOne.mockResolvedValue({
        id: "inv-1",
        quantity: 10,
        productId: "prod-1",
      });
      lpnRepo.findOne.mockResolvedValue({
        id: "lpn-1",
        status: NSLpn.EStatus.AVAILABLE,
        locationId: "stg-1",
      });
      putawayTaskRepo.count.mockResolvedValue(0);

      await service.confirmPutaway("inb-1", {
        lpnId: "lpn-1",
        toLocationId: "sto-1",
      });

      expect(inventoryService.move).toHaveBeenCalledWith(
        expect.objectContaining({
          inventoryId: "inv-1",
          toLocationId: "sto-1",
          quantity: 10,
        }),
      );
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        "lpn.stored",
        expect.objectContaining({ lpnId: "lpn-1", inboundId: "inb-1" }),
      );
    });

    it("rejects putaway when inbound is still RECEIVING", async () => {
      inboundRepo.findOne.mockResolvedValue({
        ...inboundBase,
        status: NSInbound.EInboundStatus.RECEIVING,
      });

      await expect(
        service.confirmPutaway("inb-1", {
          lpnId: "lpn-1",
          toLocationId: "sto-1",
        }),
      ).rejects.toBeInstanceOf(BusinessException);
    });

    it("rejects putaway when QC not PASSED", async () => {
      inboundRepo.findOne.mockResolvedValue({
        ...inboundBase,
        status: NSInbound.EInboundStatus.RECEIVED,
      });
      putawayTaskRepo.findOne.mockResolvedValue({
        id: "task-1",
        status: NSInbound.EPutawayTaskStatus.PENDING,
        qcStatus: NSInbound.EQcStatus.PENDING,
      });

      await expect(
        service.confirmPutaway("inb-1", {
          lpnId: "lpn-1",
          toLocationId: "sto-1",
        }),
      ).rejects.toBeInstanceOf(BusinessException);
    });
  });

  describe("qc", () => {
    it("PASS marks task for putaway", async () => {
      inboundRepo.findOne
        .mockResolvedValueOnce({
          ...inboundBase,
          status: NSInbound.EInboundStatus.RECEIVED,
        })
        .mockResolvedValueOnce({
          ...inboundBase,
          status: NSInbound.EInboundStatus.RECEIVED,
        });
      putawayTaskRepo.findOne.mockResolvedValue({
        id: "task-1",
        inboundItemId: "item-1",
        fromLocationId: "stg-1",
        quantity: 10,
        status: NSInbound.EPutawayTaskStatus.PENDING,
        qcStatus: NSInbound.EQcStatus.PENDING,
      });
      inboundItemRepo.findOne.mockResolvedValue({
        id: "item-1",
        productId: "prod-1",
      });
      inventoryRepo.findOne.mockResolvedValue({ id: "inv-1", quantity: 10 });

      await service.qc("inb-1", {
        lpnId: "lpn-1",
        result: NSInbound.EQcResult.PASS,
      });

      expect(putawayTaskRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ qcStatus: NSInbound.EQcStatus.PASSED }),
      );
      expect(outboxService.enqueue).toHaveBeenCalledWith(
        expect.objectContaining({ eventName: "inbound.checked" }),
      );
    });

    it("FAIL holds inventory as QA_HOLD and cancels putaway", async () => {
      inboundRepo.findOne
        .mockResolvedValueOnce({
          ...inboundBase,
          status: NSInbound.EInboundStatus.RECEIVED,
        })
        .mockResolvedValueOnce({
          ...inboundBase,
          status: NSInbound.EInboundStatus.RECEIVED,
        });
      putawayTaskRepo.findOne.mockResolvedValue({
        id: "task-1",
        inboundItemId: "item-1",
        fromLocationId: "stg-1",
        quantity: 10,
        status: NSInbound.EPutawayTaskStatus.PENDING,
        qcStatus: NSInbound.EQcStatus.PENDING,
      });
      inboundItemRepo.findOne.mockResolvedValue({
        id: "item-1",
        productId: "prod-1",
      });
      inventoryRepo.findOne.mockResolvedValue({ id: "inv-1", quantity: 10 });

      await service.qc("inb-1", {
        lpnId: "lpn-1",
        result: NSInbound.EQcResult.FAIL,
        note: "seal broken",
      });

      expect(inventoryService.hold).toHaveBeenCalledWith(
        expect.objectContaining({
          inventoryId: "inv-1",
          targetStatus: NSInventory.EStatus.QA_HOLD,
        }),
      );
      expect(putawayTaskRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          qcStatus: NSInbound.EQcStatus.FAILED,
          status: NSInbound.EPutawayTaskStatus.CANCELLED,
        }),
      );
    });

    it("partial QC lines hold fail qty and keep pass qty on putaway task", async () => {
      inboundRepo.findOne
        .mockResolvedValueOnce({
          ...inboundBase,
          status: NSInbound.EInboundStatus.RECEIVED,
        })
        .mockResolvedValueOnce({
          ...inboundBase,
          status: NSInbound.EInboundStatus.RECEIVED,
        });
      putawayTaskRepo.findOne.mockResolvedValue({
        id: "task-1",
        inboundItemId: "item-1",
        fromLocationId: "stg-1",
        quantity: 10,
        status: NSInbound.EPutawayTaskStatus.PENDING,
        qcStatus: NSInbound.EQcStatus.PENDING,
      });
      inboundItemRepo.findOne.mockResolvedValue({
        id: "item-1",
        productId: "prod-1",
      });
      inventoryRepo.findOne
        .mockResolvedValueOnce({ id: "inv-1", quantity: 10 })
        .mockResolvedValueOnce({ id: "inv-1", quantity: 7 });

      await service.qc("inb-1", {
        lpnId: "lpn-1",
        lines: [
          { result: NSInbound.EQcResult.PASS, quantity: 7 },
          { result: NSInbound.EQcResult.FAIL, quantity: 3, note: "damaged box" },
        ],
      });

      expect(inventoryService.hold).toHaveBeenCalledWith(
        expect.objectContaining({
          inventoryId: "inv-1",
          quantity: 3,
          targetStatus: NSInventory.EStatus.QA_HOLD,
        }),
      );
      expect(putawayTaskRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          quantity: 7,
          qcStatus: NSInbound.EQcStatus.PASSED,
          status: NSInbound.EPutawayTaskStatus.PENDING,
        }),
      );
    });
  });
});
