import { getQueueToken } from "@nestjs/bullmq";
import { Test, TestingModule } from "@nestjs/testing";
import { NSWebhook } from "~/common/enums";
import { WebhookDeliveryRepo, WebhookEndpointRepo } from "~/domains/primary";
import { WEBHOOK_QUEUE } from "../../queue/webhook.constants";
import { WebhookService } from "./webhook.service";

jest.mock("typeorm-transactional", () => ({
  Transactional: () => () => undefined,
}));
jest.mock("../client-session.context", () => ({
  clientSessionContext: { tenantId: "tenant-1" },
}));

describe("WebhookService", () => {
  let service: WebhookService;
  let endpointRepo: { find: jest.Mock };
  let deliveryRepo: { find: jest.Mock; save: jest.Mock; create: jest.Mock };
  let webhookQueue: { add: jest.Mock };

  beforeEach(async () => {
    endpointRepo = { find: jest.fn() };
    deliveryRepo = {
      find: jest.fn().mockResolvedValue([]),
      create: jest.fn((row) => ({ ...row })),
      save: jest.fn(async (row) => ({ id: row.id ?? "del-1", ...row })),
    };
    webhookQueue = { add: jest.fn().mockResolvedValue({}) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WebhookService,
        { provide: WebhookEndpointRepo, useValue: endpointRepo },
        { provide: WebhookDeliveryRepo, useValue: deliveryRepo },
        { provide: getQueueToken(WEBHOOK_QUEUE), useValue: webhookQueue },
      ],
    }).compile();

    service = module.get(WebhookService);
    jest.clearAllMocks();
  });

  it("creates PENDING delivery and enqueues BullMQ job", async () => {
    endpointRepo.find.mockResolvedValue([
      {
        id: "ep-1",
        url: "https://example.com/hook",
        events: [NSWebhook.EEvent.INBOUND_RECEIVED],
        isActive: true,
        secret: null,
      },
    ]);

    await service.dispatch(NSWebhook.EEvent.INBOUND_RECEIVED, {
      inboundId: "inb-1",
      warehouseId: "wh-1",
      tenantId: "tenant-1",
    });

    expect(deliveryRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        status: NSWebhook.EDeliveryStatus.PENDING,
        event: NSWebhook.EEvent.INBOUND_RECEIVED,
      }),
    );
    expect(webhookQueue.add).toHaveBeenCalledWith(
      "deliver",
      { deliveryId: "del-1" },
      expect.objectContaining({ jobId: "webhook:del-1" }),
    );
  });

  it("skips enqueue when SUCCESS delivery already exists for reference", async () => {
    endpointRepo.find.mockResolvedValue([
      {
        id: "ep-1",
        url: "https://example.com/hook",
        events: [NSWebhook.EEvent.OUTBOUND_SHIPPED],
        isActive: true,
        secret: null,
      },
    ]);
    deliveryRepo.find.mockResolvedValue([
      {
        status: NSWebhook.EDeliveryStatus.SUCCESS,
        payload: { data: { outboundId: "out-1" } },
      },
    ]);

    await service.dispatch(NSWebhook.EEvent.OUTBOUND_SHIPPED, {
      outboundId: "out-1",
      tenantId: "tenant-1",
    });

    expect(webhookQueue.add).not.toHaveBeenCalled();
  });
});
