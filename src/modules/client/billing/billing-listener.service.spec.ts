import { Test, TestingModule } from "@nestjs/testing";
import { NSBilling } from "~/common/enums";
import { InboundItemRepo, OutboundRepo } from "~/domains/primary";
import { BillingListenerService } from "./billing-listener.service";
import { BillingService } from "./billing.service";

describe("BillingListenerService", () => {
  let listener: BillingListenerService;
  let billingService: {
    findSoleActiveContractByWarehouse: jest.Mock;
    findActiveContract: jest.Mock;
    recordHandlingEvent: jest.Mock;
  };
  let outboundRepo: { findOne: jest.Mock };

  const contract = {
    id: "ctr-1",
    tenantId: "tenant-1",
    customerId: "cus-1",
    warehouseId: "wh-1",
  };

  beforeEach(async () => {
    billingService = {
      findSoleActiveContractByWarehouse: jest.fn(),
      findActiveContract: jest.fn(),
      recordHandlingEvent: jest.fn(),
    };
    outboundRepo = { findOne: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BillingListenerService,
        { provide: BillingService, useValue: billingService },
        { provide: InboundItemRepo, useValue: { find: jest.fn() } },
        { provide: OutboundRepo, useValue: outboundRepo },
      ],
    }).compile();

    listener = module.get(BillingListenerService);
  });

  describe("onOutboundShipped", () => {
    it("bills shipment delta with SHIPMENT reference", async () => {
      outboundRepo.findOne.mockResolvedValue({
        id: "out-1",
        customerId: "cus-1",
        warehouseId: "wh-1",
        tenantId: "tenant-1",
      });
      billingService.findActiveContract.mockResolvedValue(contract);

      await listener.onOutboundShipped({
        outboundId: "out-1",
        shipmentId: "shp-1",
        warehouseId: "wh-1",
        quantity: 4,
      });

      expect(billingService.recordHandlingEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: NSBilling.EBillingEventType.OUTBOUND_SHIPPED,
          quantity: 4,
          referenceType: "SHIPMENT",
          referenceId: "shp-1",
        }),
      );
    });

    it("skips when shipmentId is missing", async () => {
      await listener.onOutboundShipped({
        outboundId: "out-1",
        warehouseId: "wh-1",
        quantity: 4,
      });

      expect(billingService.recordHandlingEvent).not.toHaveBeenCalled();
    });
  });
});
