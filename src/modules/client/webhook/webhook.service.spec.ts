import { Test, TestingModule } from "@nestjs/testing";
import axios from "axios";
import { NSWebhook } from "~/common/enums";
import { WebhookDeliveryRepo, WebhookEndpointRepo } from "~/domains/primary";
import { WebhookService } from "./webhook.service";

jest.mock("axios");
jest.mock("typeorm-transactional", () => ({
  Transactional: () => () => undefined,
}));
jest.mock("../client-session.context", () => ({
  clientSessionContext: { tenantId: "tenant-1" },
}));

describe("WebhookService", () => {
  let service: WebhookService;
  let endpointRepo: { find: jest.Mock };
  let deliveryRepo: { save: jest.Mock; create: jest.Mock };

  beforeEach(async () => {
    endpointRepo = { find: jest.fn() };
    deliveryRepo = {
      create: jest.fn((row) => ({ ...row })),
      save: jest.fn(async (row) => ({ id: row.id ?? "del-1", ...row })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WebhookService,
        { provide: WebhookEndpointRepo, useValue: endpointRepo },
        { provide: WebhookDeliveryRepo, useValue: deliveryRepo },
      ],
    }).compile();

    service = module.get(WebhookService);
    jest.clearAllMocks();
  });

  it("creates delivery and posts to subscribed endpoint", async () => {
    endpointRepo.find.mockResolvedValue([
      {
        id: "ep-1",
        url: "https://example.com/hook",
        events: [NSWebhook.EEvent.INBOUND_RECEIVED],
        isActive: true,
        secret: null,
      },
    ]);
    (axios.post as jest.Mock).mockResolvedValue({
      status: 200,
      data: { ok: true },
    });

    await service.dispatch(NSWebhook.EEvent.INBOUND_RECEIVED, {
      inboundId: "inb-1",
      warehouseId: "wh-1",
      tenantId: "tenant-1",
    });

    expect(axios.post).toHaveBeenCalledWith(
      "https://example.com/hook",
      expect.objectContaining({ event: NSWebhook.EEvent.INBOUND_RECEIVED }),
      expect.objectContaining({
        headers: expect.objectContaining({
          "X-Wms-Event": NSWebhook.EEvent.INBOUND_RECEIVED,
        }),
      }),
    );
    expect(deliveryRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        status: NSWebhook.EDeliveryStatus.SUCCESS,
      }),
    );
  });

  it("marks delivery FAILED when partner returns non-2xx", async () => {
    endpointRepo.find.mockResolvedValue([
      {
        id: "ep-1",
        url: "https://example.com/hook",
        events: [NSWebhook.EEvent.OUTBOUND_SHIPPED],
        isActive: true,
        secret: null,
      },
    ]);
    (axios.post as jest.Mock).mockResolvedValue({
      status: 500,
      data: "error",
    });

    await service.dispatch(NSWebhook.EEvent.OUTBOUND_SHIPPED, {
      outboundId: "out-1",
      tenantId: "tenant-1",
    });

    expect(deliveryRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        status: NSWebhook.EDeliveryStatus.FAILED,
        responseCode: 500,
      }),
    );
  });
});
