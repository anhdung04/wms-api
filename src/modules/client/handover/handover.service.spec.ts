import { Test, TestingModule } from "@nestjs/testing";
import { BusinessException } from "~/@systems/exceptions";
import { NSOutbound } from "~/common/enums";
import {
  CarrierRepo,
  ContainerRepo,
  HandoverDetailRepo,
  HandoverSessionRepo,
  ShipmentRepo,
  WarehouseRepo,
} from "~/domains/primary";
import { OutboxService } from "~/modules/outbox/outbox.service";
import { OutboundService } from "../outbound/outbound.service";
import { HandoverService } from "./handover.service";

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

describe("HandoverService", () => {
  let service: HandoverService;
  let sessionRepo: Record<string, jest.Mock>;
  let detailRepo: Record<string, jest.Mock>;
  let containerRepo: Record<string, jest.Mock>;
  let shipmentRepo: Record<string, jest.Mock>;
  let outboundService: {
    ship: jest.Mock;
    reverseShipContainer: jest.Mock;
  };
  let outboxService: { enqueue: jest.Mock };

  beforeEach(async () => {
    sessionRepo = {
      findOne: jest.fn(),
      save: jest.fn(async (row) => ({ id: row.id ?? "sess-1", ...row })),
      create: jest.fn((row) => ({ ...row })),
    };
    detailRepo = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(null),
      save: jest.fn(async (row) => row),
      create: jest.fn((row) => ({ ...row })),
      count: jest.fn().mockResolvedValue(0),
    };
    containerRepo = { findOne: jest.fn() };
    shipmentRepo = { findOne: jest.fn() };
    outboundService = {
      ship: jest.fn().mockResolvedValue({}),
      reverseShipContainer: jest.fn().mockResolvedValue({ id: "out-1" }),
    };
    outboxService = { enqueue: jest.fn().mockResolvedValue({}) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HandoverService,
        { provide: HandoverSessionRepo, useValue: sessionRepo },
        { provide: HandoverDetailRepo, useValue: detailRepo },
        { provide: ShipmentRepo, useValue: shipmentRepo },
        { provide: ContainerRepo, useValue: containerRepo },
        { provide: WarehouseRepo, useValue: { findOne: jest.fn() } },
        { provide: CarrierRepo, useValue: { findOne: jest.fn() } },
        { provide: OutboundService, useValue: outboundService },
        { provide: OutboxService, useValue: outboxService },
      ],
    }).compile();

    service = module.get(HandoverService);
  });

  describe("scanContainer", () => {
    it("ships ACTIVE container then attaches to session", async () => {
      sessionRepo.findOne
        .mockResolvedValueOnce({
          id: "sess-1",
          warehouseId: "wh-1",
          carrierId: "car-1",
          status: NSOutbound.EHandoverStatus.IN_PROGRESS,
        })
        .mockResolvedValueOnce({
          id: "sess-1",
          warehouseId: "wh-1",
          carrierId: "car-1",
          status: NSOutbound.EHandoverStatus.IN_PROGRESS,
        });
      containerRepo.findOne
        .mockResolvedValueOnce({
          id: "cnt-1",
          barcode: "CNT-1",
          warehouseId: "wh-1",
          outboundId: "out-1",
          status: NSOutbound.EContainerStatus.ACTIVE,
          shipmentId: null,
        })
        .mockResolvedValueOnce({
          id: "cnt-1",
          barcode: "CNT-1",
          warehouseId: "wh-1",
          outboundId: "out-1",
          status: NSOutbound.EContainerStatus.SHIPPED,
          shipmentId: "shp-1",
        });
      detailRepo.findOne.mockResolvedValue(null);
      detailRepo.find.mockResolvedValue([]);

      await service.scanContainer("sess-1", {
        barcode: "CNT-1",
        awbNumber: "AWB-9",
      });

      expect(outboundService.ship).toHaveBeenCalledWith(
        "out-1",
        expect.objectContaining({
          containerIds: ["cnt-1"],
          carrierId: "car-1",
          trackingNumber: "AWB-9",
        }),
      );
      expect(detailRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          sessionId: "sess-1",
          shipmentId: "shp-1",
          outboundId: "out-1",
          containerId: "cnt-1",
          awbNumber: "AWB-9",
        }),
      );
      expect(outboxService.enqueue).toHaveBeenCalledWith(
        expect.objectContaining({
          eventName: "handover.container_scanned",
          payload: expect.objectContaining({ shippedNow: true }),
        }),
      );
    });

    it("attaches already SHIPPED container without re-shipping", async () => {
      sessionRepo.findOne
        .mockResolvedValueOnce({
          id: "sess-1",
          warehouseId: "wh-1",
          status: NSOutbound.EHandoverStatus.IN_PROGRESS,
        })
        .mockResolvedValueOnce({
          id: "sess-1",
          warehouseId: "wh-1",
          status: NSOutbound.EHandoverStatus.IN_PROGRESS,
        });
      containerRepo.findOne.mockResolvedValue({
        id: "cnt-1",
        barcode: "CNT-1",
        warehouseId: "wh-1",
        outboundId: "out-1",
        status: NSOutbound.EContainerStatus.SHIPPED,
        shipmentId: "shp-1",
      });
      detailRepo.findOne.mockResolvedValue(null);
      detailRepo.find.mockResolvedValue([]);

      await service.scanContainer("sess-1", { barcode: "CNT-1" });

      expect(outboundService.ship).not.toHaveBeenCalled();
      expect(detailRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          shipmentId: "shp-1",
          containerId: "cnt-1",
        }),
      );
      expect(outboxService.enqueue).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: expect.objectContaining({ shippedNow: false }),
        }),
      );
    });

    it("rejects unknown barcode", async () => {
      sessionRepo.findOne.mockResolvedValue({
        id: "sess-1",
        warehouseId: "wh-1",
        status: NSOutbound.EHandoverStatus.IN_PROGRESS,
      });
      containerRepo.findOne.mockResolvedValue(null);

      await expect(
        service.scanContainer("sess-1", { barcode: "NOPE" }),
      ).rejects.toBeInstanceOf(BusinessException);
    });
  });

  describe("rejectContainer", () => {
    it("reverse-ships container and marks handover detail rejected", async () => {
      sessionRepo.findOne
        .mockResolvedValueOnce({
          id: "sess-1",
          warehouseId: "wh-1",
          status: NSOutbound.EHandoverStatus.IN_PROGRESS,
        })
        .mockResolvedValueOnce({
          id: "sess-1",
          warehouseId: "wh-1",
          status: NSOutbound.EHandoverStatus.IN_PROGRESS,
        });
      containerRepo.findOne.mockResolvedValue({
        id: "cnt-1",
        warehouseId: "wh-1",
        outboundId: "out-1",
      });
      detailRepo.findOne.mockResolvedValue({
        id: "det-1",
        sessionId: "sess-1",
        containerId: "cnt-1",
        rejectedAt: null,
      });
      detailRepo.find.mockResolvedValue([
        {
          id: "det-1",
          sessionId: "sess-1",
          containerId: "cnt-1",
          rejectedAt: new Date(),
          rejectReason: "Damaged",
        },
      ]);

      await service.rejectContainer("sess-1", {
        containerId: "cnt-1",
        reason: "Damaged",
      });

      expect(outboundService.reverseShipContainer).toHaveBeenCalledWith(
        "cnt-1",
        expect.objectContaining({ reason: "Damaged" }),
      );
      expect(detailRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          rejectedAt: expect.any(Date),
          rejectReason: "Damaged",
        }),
      );
      expect(outboxService.enqueue).toHaveBeenCalledWith(
        expect.objectContaining({
          eventName: "handover.carrier_rejected",
        }),
      );
    });
  });
});
