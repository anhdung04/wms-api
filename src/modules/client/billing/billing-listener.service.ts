import { Injectable, Logger } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { NSBilling } from "~/common/enums";
import {
  InboundItemRepo,
  OutboundItemRepo,
  OutboundRepo,
} from "~/domains/primary";
import { BillingService } from "./billing.service";

@Injectable()
export class BillingListenerService {
  private readonly logger = new Logger(BillingListenerService.name);

  constructor(
    private readonly billingService: BillingService,
    @InjectRepo(InboundItemRepo)
    private readonly inboundItemRepo: InboundItemRepo,
    @InjectRepo(OutboundRepo) private readonly outboundRepo: OutboundRepo,
    @InjectRepo(OutboundItemRepo)
    private readonly outboundItemRepo: OutboundItemRepo,
  ) {}

  /**
   * Inbound has no customerId — bill only when exactly one ACTIVE contract
   * exists for the warehouse (dedicated WH MVP).
   */
  @OnEvent("inbound.received")
  async onInboundReceived(payload: {
    inboundId: string;
    warehouseId: string;
  }): Promise<void> {
    try {
      const contract =
        await this.billingService.findSoleActiveContractByWarehouse(
          payload.warehouseId,
        );
      if (!contract) return;

      const items = await this.inboundItemRepo.find({
        where: { inboundId: payload.inboundId },
      });
      const quantity = items.reduce(
        (sum, row) => sum + Number(row.receivedQuantity),
        0,
      );
      if (quantity <= 0) return;

      await this.billingService.recordHandlingEvent({
        contract,
        eventType: NSBilling.EBillingEventType.INBOUND_RECEIVED,
        quantity,
        referenceType: "INBOUND",
        referenceId: payload.inboundId,
        note: "Auto from inbound.received",
      });
    } catch (error) {
      this.logger.error(
        `Failed billing for inbound.received ${payload.inboundId}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  @OnEvent("outbound.shipped")
  async onOutboundShipped(payload: {
    outboundId: string;
    warehouseId: string;
  }): Promise<void> {
    try {
      const outbound = await this.outboundRepo.findOne({
        where: { id: payload.outboundId },
      });
      if (!outbound?.customerId) return;

      const contract = await this.billingService.findActiveContract(
        outbound.customerId,
        outbound.warehouseId,
        outbound.tenantId,
      );
      if (!contract) return;

      const items = await this.outboundItemRepo.find({
        where: { outboundId: outbound.id },
      });
      const quantity = items.reduce(
        (sum, row) => sum + Number(row.shippedQuantity),
        0,
      );
      if (quantity <= 0) return;

      await this.billingService.recordHandlingEvent({
        contract,
        eventType: NSBilling.EBillingEventType.OUTBOUND_SHIPPED,
        quantity,
        referenceType: "OUTBOUND",
        referenceId: payload.outboundId,
        note: "Auto from outbound.shipped",
      });
    } catch (error) {
      this.logger.error(
        `Failed billing for outbound.shipped ${payload.outboundId}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
