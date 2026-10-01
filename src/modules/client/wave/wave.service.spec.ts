import { Test, TestingModule } from "@nestjs/testing";
import { BusinessException } from "~/@systems/exceptions";
import { NSLocation, NSOutbound } from "~/common/enums";
import {
  InventoryAllocationRepo,
  LocationRepo,
  MemberRepo,
  OutboundRepo,
  PickTaskRepo,
  WarehouseRepo,
  WaveRepo,
} from "~/domains/primary";
import { OutboxService } from "~/modules/outbox/outbox.service";
import { WaveService } from "./wave.service";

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

describe("WaveService", () => {
  let service: WaveService;
  let waveRepo: Record<string, jest.Mock>;
  let outboundRepo: Record<string, jest.Mock>;
  let allocationRepo: Record<string, jest.Mock>;
  let pickTaskRepo: Record<string, jest.Mock>;
  let locationRepo: Record<string, jest.Mock>;
  let warehouseRepo: Record<string, jest.Mock>;
  let memberRepo: Record<string, jest.Mock>;
  let outboxService: { enqueue: jest.Mock };

  beforeEach(async () => {
    waveRepo = {
      findOne: jest.fn(),
      save: jest.fn(async (row) => ({ id: row.id ?? "wave-1", ...row })),
      create: jest.fn((row) => ({ ...row })),
    };
    outboundRepo = {
      find: jest.fn(),
      save: jest.fn(async (row) => row),
    };
    allocationRepo = {
      find: jest.fn().mockResolvedValue([]),
    };
    pickTaskRepo = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(null),
      save: jest.fn(async (row) => ({ id: row.id ?? "task-1", ...row })),
      create: jest.fn((row) => ({ ...row })),
      count: jest.fn().mockResolvedValue(0),
    };
    locationRepo = { findOne: jest.fn() };
    warehouseRepo = { findOne: jest.fn() };
    memberRepo = { findOne: jest.fn() };
    outboxService = { enqueue: jest.fn().mockResolvedValue({}) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WaveService,
        { provide: WaveRepo, useValue: waveRepo },
        { provide: OutboundRepo, useValue: outboundRepo },
        { provide: InventoryAllocationRepo, useValue: allocationRepo },
        { provide: PickTaskRepo, useValue: pickTaskRepo },
        { provide: LocationRepo, useValue: locationRepo },
        { provide: WarehouseRepo, useValue: warehouseRepo },
        { provide: MemberRepo, useValue: memberRepo },
        { provide: OutboxService, useValue: outboxService },
      ],
    }).compile();

    service = module.get(WaveService);
  });

  describe("create", () => {
    it("creates wave and links outbounds", async () => {
      warehouseRepo.findOne.mockResolvedValue({ id: "wh-1" });
      outboundRepo.find
        .mockResolvedValueOnce([
          {
            id: "out-1",
            referenceNumber: "SO-1",
            warehouseId: "wh-1",
            status: NSOutbound.EOutboundStatus.ALLOCATED,
            waveId: null,
          },
        ])
        .mockResolvedValueOnce([
          {
            id: "out-1",
            waveId: "wave-1",
            status: NSOutbound.EOutboundStatus.ALLOCATED,
          },
        ]);
      waveRepo.findOne.mockResolvedValue({
        id: "wave-1",
        warehouseId: "wh-1",
        status: NSOutbound.EWaveStatus.CREATED,
      });
      pickTaskRepo.find.mockResolvedValue([]);

      const result = await service.create({
        warehouseId: "wh-1",
        outboundIds: ["out-1"],
      });

      expect(outboundRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ id: "out-1", waveId: "wave-1" }),
      );
      expect(result.id).toBe("wave-1");
    });

    it("rejects outbound not allocated", async () => {
      warehouseRepo.findOne.mockResolvedValue({ id: "wh-1" });
      outboundRepo.find.mockResolvedValue([
        {
          id: "out-1",
          referenceNumber: "SO-1",
          warehouseId: "wh-1",
          status: NSOutbound.EOutboundStatus.PENDING,
          waveId: null,
        },
      ]);

      await expect(
        service.create({ warehouseId: "wh-1", outboundIds: ["out-1"] }),
      ).rejects.toBeInstanceOf(BusinessException);
    });
  });

  describe("release", () => {
    it("creates PENDING pick tasks and enqueues wave.released", async () => {
      waveRepo.findOne.mockResolvedValue({
        id: "wave-1",
        warehouseId: "wh-1",
        status: NSOutbound.EWaveStatus.CREATED,
      });
      outboundRepo.find
        .mockResolvedValueOnce([
          { id: "out-1", warehouseId: "wh-1", waveId: "wave-1" },
        ])
        .mockResolvedValueOnce([
          { id: "out-1", warehouseId: "wh-1", waveId: "wave-1" },
        ]);
      locationRepo.findOne.mockResolvedValue({
        id: "stg-1",
        locationType: NSLocation.ELocationType.STAGING,
      });
      allocationRepo.find.mockResolvedValue([
        {
          id: "alloc-1",
          outboundId: "out-1",
          locationId: "sto-1",
          quantity: 5,
          status: NSOutbound.EAllocationStatus.ALLOCATED,
        },
      ]);
      pickTaskRepo.findOne.mockResolvedValue(null);
      pickTaskRepo.find.mockResolvedValue([]);

      await service.release("wave-1");

      expect(pickTaskRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          allocationId: "alloc-1",
          waveId: "wave-1",
          fromLocationId: "sto-1",
          toLocationId: "stg-1",
          quantity: 5,
          status: NSOutbound.EPickTaskStatus.PENDING,
        }),
      );
      expect(waveRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          status: NSOutbound.EWaveStatus.RELEASED,
        }),
      );
      expect(outboxService.enqueue).toHaveBeenCalledWith(
        expect.objectContaining({ eventName: "wave.released" }),
      );
    });
  });

  describe("assign", () => {
    it("assigns member to PENDING tasks", async () => {
      waveRepo.findOne.mockResolvedValue({
        id: "wave-1",
        warehouseId: "wh-1",
        status: NSOutbound.EWaveStatus.RELEASED,
      });
      memberRepo.findOne.mockResolvedValue({ id: "mem-1" });
      pickTaskRepo.find
        .mockResolvedValueOnce([
          {
            id: "task-1",
            waveId: "wave-1",
            status: NSOutbound.EPickTaskStatus.PENDING,
          },
        ])
        .mockResolvedValueOnce([]);
      outboundRepo.find.mockResolvedValue([]);

      await service.assign("wave-1", { memberId: "mem-1" });

      expect(pickTaskRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "task-1",
          assigneeMemberId: "mem-1",
        }),
      );
    });
  });
});
