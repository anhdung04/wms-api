import { EventEmitter2 } from "@nestjs/event-emitter";
import { OutboxService } from "~/modules/outbox/outbox.service";
import { Test, TestingModule } from "@nestjs/testing";
import { BusinessException } from "~/@systems/exceptions";
import { NSInventory, NSLocation, NSOutbound } from "~/common/enums";
import {
  CarrierRepo,
  ContainerRepo,
  CustomerRepo,
  InventoryAllocationRepo,
  InventoryRepo,
  LocationRepo,
  OutboundItemRepo,
  OutboundRepo,
  PackItemRepo,
  PackRepo,
  PickTaskRepo,
  ProductRepo,
  ShipmentRepo,
  UomRepo,
  WarehouseRepo,
} from "~/domains/primary";
import { InventoryService } from "../inventory/inventory.service";
import { NumberingConfigService } from "../numbering-config/numbering-config.service";
import { OutboundService } from "./outbound.service";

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

describe("OutboundService", () => {
  let service: OutboundService;
  let outboundRepo: Record<string, jest.Mock>;
  let outboundItemRepo: Record<string, jest.Mock>;
  let allocationRepo: Record<string, jest.Mock>;
  let pickTaskRepo: Record<string, jest.Mock>;
  let packRepo: Record<string, jest.Mock>;
  let packItemRepo: Record<string, jest.Mock>;
  let containerRepo: Record<string, jest.Mock>;
  let shipmentRepo: Record<string, jest.Mock>;
  let locationRepo: Record<string, jest.Mock>;
  let inventoryRepo: Record<string, jest.Mock>;
  let inventoryService: {
    adjust: jest.Mock;
    move: jest.Mock;
    assignToContainer: jest.Mock;
  };
  let eventEmitter: { emit: jest.Mock };
  let outboxService: { enqueue: jest.Mock };

  const makeOutbound = (overrides: Record<string, unknown> = {}) => ({
    id: "out-1",
    tenantId: "tenant-1",
    warehouseId: "wh-1",
    referenceNumber: "SO-1",
    status: NSOutbound.EOutboundStatus.PENDING,
    items: [
      {
        id: "item-1",
        productId: "prod-1",
        uomId: "uom-1",
        requestedQuantity: 10,
        allocatedQuantity: 0,
        pickedQuantity: 0,
        shippedQuantity: 0,
        backorderQuantity: 0,
      },
    ],
    ...overrides,
  });

  beforeEach(async () => {
    outboundRepo = {
      findOne: jest.fn(),
      findPagination: jest.fn(),
      save: jest.fn(async (row) => ({ id: row.id ?? "out-1", ...row })),
      create: jest.fn((row) => ({ ...row })),
    };
    outboundItemRepo = {
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
      save: jest.fn(async (row) => row),
      create: jest.fn((row) => ({ ...row })),
    };
    allocationRepo = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(),
      save: jest.fn(async (row) => ({ id: row.id ?? "alloc-1", ...row })),
      create: jest.fn((row) => ({ ...row })),
      count: jest.fn().mockResolvedValue(0),
    };
    pickTaskRepo = {
      save: jest.fn(async (row) => row),
      create: jest.fn((row) => ({ ...row })),
      findOne: jest.fn().mockResolvedValue(null),
    };
    packRepo = {
      save: jest.fn(async (row) => ({ id: row.id ?? "pack-1", ...row })),
      create: jest.fn((row) => ({ ...row })),
      findOne: jest.fn().mockResolvedValue(null),
    };
    packItemRepo = {
      save: jest.fn(async (row) => row),
      create: jest.fn((row) => ({ ...row })),
      find: jest.fn().mockResolvedValue([]),
    };
    containerRepo = {
      save: jest.fn(async (row) => ({ id: row.id ?? "cnt-1", ...row })),
      create: jest.fn((row) => ({ ...row })),
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
    };
    shipmentRepo = {
      save: jest.fn(async (row) => ({ id: row.id ?? "shp-1", ...row })),
      create: jest.fn((row) => ({ ...row })),
      findOne: jest.fn(),
    };
    locationRepo = { find: jest.fn(), findOne: jest.fn() };
    inventoryRepo = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(async ({ where }) => {
        const rows = await inventoryRepo.find();
        return Array.isArray(rows)
          ? (rows.find((row: { id?: string }) => row.id === where.id) ?? null)
          : null;
      }),
    };
    inventoryService = {
      adjust: jest.fn().mockResolvedValue({ id: "inv-stg-restored" }),
      move: jest.fn().mockResolvedValue({
        source: { id: "inv-1" },
        target: { id: "inv-stg", locationId: "stg-1" },
      }),
      assignToContainer: jest.fn().mockResolvedValue({
        source: { id: "inv-stg" },
        target: { id: "inv-cnt", containerId: "cnt-1" },
      }),
    };
    eventEmitter = { emit: jest.fn() };
    outboxService = { enqueue: jest.fn().mockResolvedValue({}) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OutboundService,
        { provide: OutboundRepo, useValue: outboundRepo },
        { provide: OutboundItemRepo, useValue: outboundItemRepo },
        { provide: InventoryAllocationRepo, useValue: allocationRepo },
        { provide: PickTaskRepo, useValue: pickTaskRepo },
        { provide: PackRepo, useValue: packRepo },
        { provide: PackItemRepo, useValue: packItemRepo },
        { provide: ContainerRepo, useValue: containerRepo },
        { provide: ShipmentRepo, useValue: shipmentRepo },
        { provide: CarrierRepo, useValue: { findOne: jest.fn() } },
        { provide: WarehouseRepo, useValue: { findOne: jest.fn() } },
        { provide: CustomerRepo, useValue: { findOne: jest.fn() } },
        { provide: ProductRepo, useValue: { findOne: jest.fn() } },
        { provide: UomRepo, useValue: { findOne: jest.fn() } },
        { provide: LocationRepo, useValue: locationRepo },
        { provide: InventoryRepo, useValue: inventoryRepo },
        { provide: InventoryService, useValue: inventoryService },
        {
          provide: NumberingConfigService,
          useValue: { nextReference: jest.fn().mockResolvedValue("SO-0001") },
        },
        { provide: EventEmitter2, useValue: eventEmitter },
        { provide: OutboxService, useValue: outboxService },
      ],
    }).compile();

    service = module.get(OutboundService);
  });

  describe("allocate", () => {
    it("rejects oversell when stock is insufficient", async () => {
      outboundRepo.findOne.mockResolvedValue(makeOutbound());
      locationRepo.find.mockResolvedValue([
        { id: "sto-1", locationType: NSLocation.ELocationType.STORAGE },
      ]);
      inventoryRepo.find.mockResolvedValue([
        {
          id: "inv-1",
          productId: "prod-1",
          locationId: "sto-1",
          quantity: 3,
          inventoryStatus: NSInventory.EStatus.GOOD,
          createdDate: new Date("2026-01-01"),
        },
      ]);
      allocationRepo.find.mockResolvedValue([]);

      await expect(service.allocate("out-1")).rejects.toBeInstanceOf(
        BusinessException,
      );
    });

    it("allocates FIFO without overselling available qty", async () => {
      outboundRepo.findOne
        .mockResolvedValueOnce(makeOutbound())
        .mockResolvedValueOnce(
          makeOutbound({ status: NSOutbound.EOutboundStatus.ALLOCATED }),
        );
      locationRepo.find.mockResolvedValue([
        { id: "sto-1", locationType: NSLocation.ELocationType.STORAGE },
      ]);
      inventoryRepo.find.mockResolvedValue([
        {
          id: "inv-old",
          productId: "prod-1",
          locationId: "sto-1",
          quantity: 6,
          inventoryStatus: NSInventory.EStatus.GOOD,
          createdDate: new Date("2026-01-01"),
        },
        {
          id: "inv-new",
          productId: "prod-1",
          locationId: "sto-1",
          quantity: 10,
          inventoryStatus: NSInventory.EStatus.GOOD,
          createdDate: new Date("2026-02-01"),
        },
      ]);
      allocationRepo.find.mockResolvedValue([]);

      await service.allocate("out-1");

      expect(allocationRepo.save).toHaveBeenCalledTimes(2);
      expect(allocationRepo.create).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ inventoryId: "inv-old", quantity: 6 }),
      );
      expect(allocationRepo.create).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ inventoryId: "inv-new", quantity: 4 }),
      );
    });

    it("allocates FEFO by earliest expiry first", async () => {
      outboundRepo.findOne
        .mockResolvedValueOnce(makeOutbound())
        .mockResolvedValueOnce(
          makeOutbound({ status: NSOutbound.EOutboundStatus.ALLOCATED }),
        );
      locationRepo.find.mockResolvedValue([
        { id: "sto-1", locationType: NSLocation.ELocationType.STORAGE },
      ]);
      inventoryRepo.find.mockResolvedValue([
        {
          id: "inv-later",
          productId: "prod-1",
          locationId: "sto-1",
          quantity: 10,
          inventoryStatus: NSInventory.EStatus.GOOD,
          expiryDate: "2027-06-01",
          createdDate: new Date("2026-01-01"),
        },
        {
          id: "inv-soon",
          productId: "prod-1",
          locationId: "sto-1",
          quantity: 10,
          inventoryStatus: NSInventory.EStatus.GOOD,
          expiryDate: "2026-09-01",
          createdDate: new Date("2026-02-01"),
        },
      ]);
      allocationRepo.find.mockResolvedValue([]);

      await service.allocate("out-1", {
        strategy: NSOutbound.EAllocationLogic.FEFO,
      });

      expect(allocationRepo.create).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ inventoryId: "inv-soon", quantity: 10 }),
      );
    });

    it("allowPartial allocates available qty when short", async () => {
      outboundRepo.findOne
        .mockResolvedValueOnce(makeOutbound())
        .mockResolvedValueOnce(
          makeOutbound({
            status: NSOutbound.EOutboundStatus.PARTIALLY_ALLOCATED,
          }),
        );
      locationRepo.find.mockResolvedValue([
        { id: "sto-1", locationType: NSLocation.ELocationType.STORAGE },
      ]);
      inventoryRepo.find.mockResolvedValue([
        {
          id: "inv-1",
          productId: "prod-1",
          locationId: "sto-1",
          quantity: 3,
          inventoryStatus: NSInventory.EStatus.GOOD,
          createdDate: new Date("2026-01-01"),
        },
      ]);
      allocationRepo.find.mockResolvedValue([]);

      await service.allocate("out-1", { allowPartial: true });

      expect(allocationRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ inventoryId: "inv-1", quantity: 3 }),
      );
      expect(outboundItemRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ allocatedQuantity: 3 }),
      );
      expect(outboundRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          status: NSOutbound.EOutboundStatus.PARTIALLY_ALLOCATED,
        }),
      );
    });
  });

  describe("pick", () => {
    it("short-picks with BACKORDER and records backorderQuantity", async () => {
      outboundRepo.findOne
        .mockResolvedValueOnce(
          makeOutbound({ status: NSOutbound.EOutboundStatus.ALLOCATED }),
        )
        .mockResolvedValueOnce(
          makeOutbound({ status: NSOutbound.EOutboundStatus.PICKED }),
        );
      locationRepo.findOne.mockResolvedValue({
        id: "stg-1",
        warehouseId: "wh-1",
        locationType: NSLocation.ELocationType.STAGING,
      });
      allocationRepo.find.mockResolvedValue([
        {
          id: "alloc-1",
          outboundItemId: "item-1",
          inventoryId: "inv-1",
          locationId: "sto-1",
          quantity: 10,
          status: NSOutbound.EAllocationStatus.ALLOCATED,
        },
      ]);
      allocationRepo.count.mockResolvedValue(0);
      outboundItemRepo.findOne.mockResolvedValue({
        id: "item-1",
        requestedQuantity: 10,
        allocatedQuantity: 10,
        pickedQuantity: 0,
        backorderQuantity: 0,
      });
      outboundItemRepo.find.mockResolvedValue([
        {
          id: "item-1",
          requestedQuantity: 10,
          allocatedQuantity: 4,
          pickedQuantity: 4,
          backorderQuantity: 6,
        },
      ]);

      await service.pick("out-1", {
        allocationId: "alloc-1",
        quantity: 4,
        onShort: NSOutbound.EShortPickAction.BACKORDER,
      });

      expect(inventoryService.move).toHaveBeenCalledWith(
        expect.objectContaining({ quantity: 4 }),
        { consumeReserved: true },
      );
      expect(pickTaskRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          quantity: 4,
          status: NSOutbound.EPickTaskStatus.SHORT_PICKED,
        }),
      );
      expect(outboundItemRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          pickedQuantity: 4,
          allocatedQuantity: 4,
          backorderQuantity: 6,
        }),
      );
      expect(outboxService.enqueue).toHaveBeenCalledWith(
        expect.objectContaining({ eventName: "picking.short_picked" }),
      );
    });

    it("short-pick REALLOCATE with no stock marks gap as backorder", async () => {
      outboundRepo.findOne
        .mockResolvedValueOnce(
          makeOutbound({
            status: NSOutbound.EOutboundStatus.ALLOCATED,
            items: [
              {
                id: "item-1",
                productId: "prod-1",
                uomId: "uom-1",
                requestedQuantity: 10,
                allocatedQuantity: 10,
                pickedQuantity: 0,
                shippedQuantity: 0,
                backorderQuantity: 0,
              },
            ],
          }),
        )
        // detail after pick complete
        .mockResolvedValueOnce(
          makeOutbound({ status: NSOutbound.EOutboundStatus.PICKED }),
        );
      locationRepo.findOne.mockResolvedValue({
        id: "stg-1",
        warehouseId: "wh-1",
        locationType: NSLocation.ELocationType.STAGING,
      });
      locationRepo.find.mockResolvedValue([
        { id: "sto-1", locationType: NSLocation.ELocationType.STORAGE },
      ]);
      inventoryRepo.find.mockResolvedValue([]);
      allocationRepo.find.mockResolvedValue([
        {
          id: "alloc-1",
          outboundItemId: "item-1",
          inventoryId: "inv-1",
          locationId: "sto-1",
          quantity: 10,
          status: NSOutbound.EAllocationStatus.ALLOCATED,
        },
      ]);
      allocationRepo.count.mockResolvedValue(0);
      outboundItemRepo.findOne.mockResolvedValue({
        id: "item-1",
        requestedQuantity: 10,
        allocatedQuantity: 10,
        pickedQuantity: 0,
        backorderQuantity: 0,
      });
      outboundItemRepo.find.mockResolvedValue([
        {
          id: "item-1",
          productId: "prod-1",
          requestedQuantity: 10,
          allocatedQuantity: 4,
          pickedQuantity: 4,
          backorderQuantity: 0,
        },
      ]);

      await service.pick("out-1", {
        allocationId: "alloc-1",
        quantity: 4,
        onShort: NSOutbound.EShortPickAction.REALLOCATE,
      });

      expect(outboundItemRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ backorderQuantity: 6 }),
      );
      expect(outboundRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          status: NSOutbound.EOutboundStatus.PICKED,
        }),
      );
      expect(outboxService.enqueue).toHaveBeenCalledWith(
        expect.objectContaining({
          eventName: "picking.short_picked",
          idempotencyKey: "picking.short_picked:out-1",
        }),
      );
    });
  });

  describe("pack", () => {
    it("rejects when packed qty exceeds remaining picked qty", async () => {
      outboundRepo.findOne.mockResolvedValue(
        makeOutbound({
          status: NSOutbound.EOutboundStatus.PICKED,
          items: [
            {
              id: "item-1",
              productId: "prod-1",
              uomId: "uom-1",
              requestedQuantity: 10,
              allocatedQuantity: 10,
              pickedQuantity: 10,
              shippedQuantity: 0,
            },
          ],
        }),
      );
      allocationRepo.find.mockResolvedValue([
        {
          id: "alloc-1",
          outboundItemId: "item-1",
          inventoryId: "inv-stg",
          quantity: 10,
          status: NSOutbound.EAllocationStatus.PICKED,
        },
      ]);

      await expect(
        service.pack("out-1", {
          items: [{ outboundItemId: "item-1", quantity: 11 }],
        }),
      ).rejects.toBeInstanceOf(BusinessException);
    });

    it("allows partial pack and stamps only packed allocation qty", async () => {
      outboundRepo.findOne
        .mockResolvedValueOnce(
          makeOutbound({
            status: NSOutbound.EOutboundStatus.PICKED,
            items: [
              {
                id: "item-1",
                productId: "prod-1",
                uomId: "uom-1",
                requestedQuantity: 10,
                allocatedQuantity: 10,
                pickedQuantity: 10,
                shippedQuantity: 0,
              },
            ],
          }),
        )
        .mockResolvedValueOnce(
          makeOutbound({ status: NSOutbound.EOutboundStatus.PACKED }),
        );
      allocationRepo.find.mockResolvedValue([
        {
          id: "alloc-1",
          outboundItemId: "item-1",
          inventoryId: "inv-stg",
          quantity: 10,
          status: NSOutbound.EAllocationStatus.PICKED,
        },
      ]);

      await service.pack("out-1", {
        items: [{ outboundItemId: "item-1", quantity: 8 }],
      });

      expect(inventoryService.assignToContainer).toHaveBeenCalledWith(
        expect.objectContaining({
          inventoryId: "inv-stg",
          quantity: 8,
        }),
      );
      expect(allocationRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ quantity: 2 }),
      );
      expect(packItemRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          outboundItemId: "item-1",
          quantity: 8,
        }),
      );
    });

    it("creates container and stamps staging stock", async () => {
      outboundRepo.findOne
        .mockResolvedValueOnce(
          makeOutbound({
            status: NSOutbound.EOutboundStatus.PICKED,
            items: [
              {
                id: "item-1",
                productId: "prod-1",
                uomId: "uom-1",
                requestedQuantity: 10,
                allocatedQuantity: 10,
                pickedQuantity: 10,
                shippedQuantity: 0,
              },
            ],
          }),
        )
        .mockResolvedValueOnce(
          makeOutbound({ status: NSOutbound.EOutboundStatus.PACKED }),
        );
      allocationRepo.find.mockResolvedValue([
        {
          id: "alloc-1",
          outboundItemId: "item-1",
          inventoryId: "inv-stg",
          quantity: 10,
          status: NSOutbound.EAllocationStatus.PICKED,
        },
      ]);

      await service.pack("out-1");

      expect(containerRepo.save).toHaveBeenCalled();
      expect(inventoryService.assignToContainer).toHaveBeenCalledWith(
        expect.objectContaining({
          inventoryId: "inv-stg",
          quantity: 10,
        }),
      );
      expect(packItemRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          outboundItemId: "item-1",
          quantity: 10,
          containerId: "cnt-1",
        }),
      );
    });

    it("returns detail without new container when fully packed", async () => {
      outboundRepo.findOne.mockResolvedValue(
        makeOutbound({
          status: NSOutbound.EOutboundStatus.PACKED,
          items: [
            {
              id: "item-1",
              productId: "prod-1",
              uomId: "uom-1",
              requestedQuantity: 10,
              allocatedQuantity: 10,
              pickedQuantity: 10,
              shippedQuantity: 0,
            },
          ],
        }),
      );
      packRepo.findOne.mockResolvedValue({
        id: "pack-1",
        outboundId: "out-1",
        packageCount: 1,
      });
      packItemRepo.find.mockResolvedValue([
        { outboundItemId: "item-1", quantity: 10 },
      ]);
      allocationRepo.find.mockResolvedValue([
        {
          id: "alloc-1",
          outboundItemId: "item-1",
          inventoryId: "inv-cnt",
          quantity: 10,
          status: NSOutbound.EAllocationStatus.PICKED,
        },
      ]);

      await service.pack("out-1");

      expect(containerRepo.save).not.toHaveBeenCalled();
    });

    it("creates another container on second pack while status is PACKED", async () => {
      outboundRepo.findOne
        .mockResolvedValueOnce(
          makeOutbound({
            status: NSOutbound.EOutboundStatus.PACKED,
            items: [
              {
                id: "item-1",
                productId: "prod-1",
                uomId: "uom-1",
                requestedQuantity: 10,
                allocatedQuantity: 10,
                pickedQuantity: 10,
                shippedQuantity: 0,
              },
            ],
          }),
        )
        .mockResolvedValueOnce(
          makeOutbound({ status: NSOutbound.EOutboundStatus.PACKED }),
        );
      packRepo.findOne.mockResolvedValue({
        id: "pack-1",
        outboundId: "out-1",
        packageCount: 1,
      });
      packItemRepo.find.mockResolvedValue([
        { outboundItemId: "item-1", quantity: 8 },
      ]);
      allocationRepo.find.mockResolvedValue([
        {
          id: "alloc-1",
          outboundItemId: "item-1",
          inventoryId: "inv-stg",
          quantity: 2,
          status: NSOutbound.EAllocationStatus.PICKED,
        },
      ]);
      containerRepo.count.mockResolvedValue(1);

      await service.pack("out-1", {
        items: [{ outboundItemId: "item-1", quantity: 2 }],
      });

      expect(containerRepo.save).toHaveBeenCalled();
      expect(packRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ packageCount: 2 }),
      );
    });
  });

  describe("ship", () => {
    it("rejects ship when not PACKED", async () => {
      outboundRepo.findOne.mockResolvedValue(
        makeOutbound({ status: NSOutbound.EOutboundStatus.PICKED }),
      );

      await expect(service.ship("out-1")).rejects.toBeInstanceOf(
        BusinessException,
      );
    });

    it("returns detail idempotently when already SHIPPED", async () => {
      outboundRepo.findOne.mockResolvedValue(
        makeOutbound({ status: NSOutbound.EOutboundStatus.SHIPPED }),
      );

      await service.ship("out-1");

      expect(shipmentRepo.save).not.toHaveBeenCalled();
      expect(outboxService.enqueue).not.toHaveBeenCalled();
    });

    it("deducts container inventory and enqueues outbound.shipped", async () => {
      outboundRepo.findOne
        .mockResolvedValueOnce(
          makeOutbound({ status: NSOutbound.EOutboundStatus.PACKED }),
        )
        .mockResolvedValueOnce(
          makeOutbound({ status: NSOutbound.EOutboundStatus.COMPLETED }),
        );
      containerRepo.find.mockResolvedValue([
        {
          id: "cnt-1",
          status: NSOutbound.EContainerStatus.ACTIVE,
          outboundId: "out-1",
        },
      ]);
      inventoryRepo.find.mockResolvedValue([
        {
          id: "inv-cnt",
          containerId: "cnt-1",
          quantity: 10,
        },
      ]);
      allocationRepo.find.mockResolvedValue([
        {
          id: "alloc-1",
          outboundItemId: "item-1",
          inventoryId: "inv-cnt",
          quantity: 10,
          status: NSOutbound.EAllocationStatus.PICKED,
        },
      ]);
      outboundItemRepo.findOne.mockResolvedValue({
        id: "item-1",
        shippedQuantity: 0,
      });

      await service.ship("out-1");

      expect(inventoryService.adjust).toHaveBeenCalledWith(
        expect.objectContaining({
          inventoryId: "inv-cnt",
          delta: -10,
        }),
      );
      expect(shipmentRepo.save).toHaveBeenCalled();
      expect(containerRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "cnt-1",
          status: NSOutbound.EContainerStatus.SHIPPED,
        }),
      );
      expect(outboxService.enqueue).toHaveBeenCalledWith(
        expect.objectContaining({
          eventName: "outbound.shipped",
          payload: expect.objectContaining({
            outboundId: "out-1",
            shipmentId: "shp-1",
            containerIds: ["cnt-1"],
            quantity: 10,
          }),
        }),
      );
    });
  });

  describe("reverseShipContainer", () => {
    it("restores pack lines to staging and reverts container to ACTIVE", async () => {
      containerRepo.findOne.mockResolvedValue({
        id: "cnt-1",
        tenantId: "tenant-1",
        warehouseId: "wh-1",
        outboundId: "out-1",
        status: NSOutbound.EContainerStatus.SHIPPED,
        shipmentId: "shp-1",
      });
      outboundRepo.findOne
        .mockResolvedValueOnce(
          makeOutbound({ status: NSOutbound.EOutboundStatus.SHIPPED }),
        )
        .mockResolvedValueOnce(
          makeOutbound({ status: NSOutbound.EOutboundStatus.PACKED }),
        );
      shipmentRepo.findOne.mockResolvedValue({
        id: "shp-1",
        tenantId: "tenant-1",
        status: NSOutbound.EShipmentStatus.DISPATCHED,
      });
      locationRepo.findOne.mockResolvedValue({
        id: "stg-1",
        warehouseId: "wh-1",
        locationType: NSLocation.ELocationType.STAGING,
        status: NSLocation.EStatus.ACTIVE,
      });
      packItemRepo.find.mockResolvedValue([
        {
          outboundItemId: "item-1",
          productId: "prod-1",
          quantity: 4,
          batchNumber: "B1",
        },
      ]);
      allocationRepo.find.mockResolvedValue([
        {
          id: "alloc-1",
          outboundItemId: "item-1",
          quantity: 4,
          status: NSOutbound.EAllocationStatus.SHIPPED,
          inventoryId: "inv-old",
        },
      ]);
      outboundItemRepo.findOne.mockResolvedValue({
        id: "item-1",
        shippedQuantity: 4,
      });
      containerRepo.count
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(1)
        .mockResolvedValueOnce(0);

      await service.reverseShipContainer("cnt-1", { reason: "Carrier reject" });

      expect(inventoryService.adjust).toHaveBeenCalledWith(
        expect.objectContaining({
          productId: "prod-1",
          locationId: "stg-1",
          delta: 4,
        }),
      );
      expect(allocationRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          status: NSOutbound.EAllocationStatus.PICKED,
        }),
      );
      expect(containerRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "cnt-1",
          status: NSOutbound.EContainerStatus.ACTIVE,
          shipmentId: null,
        }),
      );
      expect(outboxService.enqueue).toHaveBeenCalledWith(
        expect.objectContaining({
          eventName: "outbound.reversed",
        }),
      );
    });

    it("rejects reverse when container is not SHIPPED", async () => {
      containerRepo.findOne.mockResolvedValue({
        id: "cnt-1",
        tenantId: "tenant-1",
        warehouseId: "wh-1",
        status: NSOutbound.EContainerStatus.ACTIVE,
        shipmentId: null,
      });

      await expect(service.reverseShipContainer("cnt-1")).rejects.toBeInstanceOf(
        BusinessException,
      );
    });
  });

  describe("cancel", () => {
    it("rejects cancel after pick", async () => {
      outboundRepo.findOne.mockResolvedValue(
        makeOutbound({ status: NSOutbound.EOutboundStatus.PICKED }),
      );

      await expect(service.cancel("out-1")).rejects.toBeInstanceOf(
        BusinessException,
      );
    });
  });
});
