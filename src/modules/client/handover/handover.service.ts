import { Injectable } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { Transactional } from "typeorm-transactional";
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
import { clientSessionContext } from "../client-session.context";
import { assertWarehouseAccess } from "../@utils/warehouse-scope.util";
import { OutboundService } from "../outbound/outbound.service";
import {
  AddHandoverDetailDto,
  CreateHandoverSessionDto,
  ScanHandoverContainerDto,
  RejectHandoverContainerDto,
} from "./dto";

@Injectable()
export class HandoverService {
  constructor(
    @InjectRepo(HandoverSessionRepo)
    private readonly sessionRepo: HandoverSessionRepo,
    @InjectRepo(HandoverDetailRepo)
    private readonly detailRepo: HandoverDetailRepo,
    @InjectRepo(ShipmentRepo) private readonly shipmentRepo: ShipmentRepo,
    @InjectRepo(ContainerRepo) private readonly containerRepo: ContainerRepo,
    @InjectRepo(WarehouseRepo) private readonly warehouseRepo: WarehouseRepo,
    @InjectRepo(CarrierRepo) private readonly carrierRepo: CarrierRepo,
    private readonly outboundService: OutboundService,
    private readonly outboxService: OutboxService,
  ) {}

  async detail(id: string) {
    const tenantId = clientSessionContext.tenantId;
    const session = await this.sessionRepo.findOne({
      where: { id, tenantId },
      relations: { carrier: true, warehouse: true },
    });
    if (!session) throw new BusinessException("Handover session not found");
    assertWarehouseAccess(session.warehouseId);

    const details = await this.detailRepo.find({
      where: { tenantId, sessionId: session.id },
      relations: { shipment: true, outbound: true, container: true },
      order: { createdDate: "ASC" },
    });
    return { ...session, details };
  }

  @Transactional()
  async createSession(dto: CreateHandoverSessionDto) {
    const tenantId = clientSessionContext.tenantId;
    assertWarehouseAccess(dto.warehouseId);

    const warehouse = await this.warehouseRepo.findOne({
      where: { id: dto.warehouseId, tenantId },
    });
    if (!warehouse) throw new BusinessException("Warehouse not found");

    if (dto.carrierId) {
      const carrier = await this.carrierRepo.findOne({
        where: { id: dto.carrierId, tenantId },
      });
      if (!carrier) throw new BusinessException("Carrier not found");
    }

    return this.sessionRepo.save(
      this.sessionRepo.create({
        tenantId,
        warehouseId: dto.warehouseId,
        carrierId: dto.carrierId ?? null,
        note: dto.note ?? null,
        status: NSOutbound.EHandoverStatus.IN_PROGRESS,
      }),
    );
  }

  @Transactional()
  async addDetail(sessionId: string, dto: AddHandoverDetailDto) {
    const tenantId = clientSessionContext.tenantId;
    const session = await this.findSessionOrFail(sessionId);
    if (session.status !== NSOutbound.EHandoverStatus.IN_PROGRESS) {
      throw new BusinessException(
        `Cannot add detail in status ${session.status}`,
      );
    }

    const shipment = await this.shipmentRepo.findOne({
      where: { id: dto.shipmentId, tenantId },
    });
    if (!shipment) throw new BusinessException("Shipment not found");
    if (shipment.warehouseId !== session.warehouseId) {
      throw new BusinessException("Shipment warehouse mismatch");
    }

    const existing = await this.detailRepo.findOne({
      where: { tenantId, sessionId, shipmentId: shipment.id },
    });
    if (existing) {
      throw new BusinessException("Shipment already on this handover session");
    }

    await this.detailRepo.save(
      this.detailRepo.create({
        tenantId,
        sessionId,
        shipmentId: shipment.id,
        outboundId: shipment.outboundId,
        awbNumber: dto.awbNumber ?? shipment.trackingNumber ?? null,
      }),
    );

    return this.detail(sessionId);
  }

  /**
   * Dock scan: ACTIVE container → ship via pack-driven path, then attach;
   * already SHIPPED container → attach existing shipment.
   */
  @Transactional()
  async scanContainer(sessionId: string, dto: ScanHandoverContainerDto) {
    const tenantId = clientSessionContext.tenantId;
    const session = await this.findSessionOrFail(sessionId);
    if (session.status !== NSOutbound.EHandoverStatus.IN_PROGRESS) {
      throw new BusinessException(
        `Cannot scan in handover status ${session.status}`,
      );
    }

    const barcode = dto.barcode.trim();
    if (!barcode) throw new BusinessException("Barcode is required");

    let container = await this.containerRepo.findOne({
      where: { tenantId, barcode },
    });
    if (!container) throw new BusinessException("Container not found");
    if (container.warehouseId !== session.warehouseId) {
      throw new BusinessException("Container warehouse mismatch");
    }

    const alreadyScanned = await this.detailRepo.findOne({
      where: { tenantId, sessionId, containerId: container.id },
    });
    if (alreadyScanned) {
      throw new BusinessException("Container already scanned on this session");
    }

    let shippedNow = false;
    if (container.status === NSOutbound.EContainerStatus.ACTIVE) {
      await this.outboundService.ship(container.outboundId, {
        containerIds: [container.id!],
        carrierId: session.carrierId ?? undefined,
        trackingNumber: dto.awbNumber,
      });
      shippedNow = true;
      container = await this.containerRepo.findOne({
        where: { id: container.id, tenantId },
      });
      if (!container) throw new BusinessException("Container not found after ship");
    }

    if (container.status !== NSOutbound.EContainerStatus.SHIPPED) {
      throw new BusinessException(
        `Cannot handover container in status ${container.status}`,
      );
    }
    if (!container.shipmentId) {
      throw new BusinessException("Shipped container has no shipment");
    }

    const shipmentOnSession = await this.detailRepo.findOne({
      where: {
        tenantId,
        sessionId,
        shipmentId: container.shipmentId,
      },
    });
    if (shipmentOnSession && !shipmentOnSession.containerId) {
      shipmentOnSession.containerId = container.id;
      if (dto.awbNumber) shipmentOnSession.awbNumber = dto.awbNumber;
      await this.detailRepo.save(shipmentOnSession);
    } else if (!shipmentOnSession) {
      await this.detailRepo.save(
        this.detailRepo.create({
          tenantId,
          sessionId,
          shipmentId: container.shipmentId,
          outboundId: container.outboundId,
          containerId: container.id,
          awbNumber: dto.awbNumber ?? null,
        }),
      );
    } else {
      throw new BusinessException("Shipment already on this handover session");
    }

    await this.outboxService.enqueue({
      eventName: "handover.container_scanned",
      idempotencyKey: `handover.container_scanned:${session.id}:${container.id}`,
      tenantId,
      payload: {
        sessionId: session.id,
        warehouseId: session.warehouseId,
        tenantId,
        containerId: container.id,
        barcode: container.barcode,
        outboundId: container.outboundId,
        shipmentId: container.shipmentId,
        shippedNow,
      },
    });

    return this.detail(sessionId);
  }

  @Transactional()
  async complete(sessionId: string) {
    const tenantId = clientSessionContext.tenantId;
    const session = await this.findSessionOrFail(sessionId);
    if (session.status !== NSOutbound.EHandoverStatus.IN_PROGRESS) {
      throw new BusinessException(
        `Cannot complete handover in status ${session.status}`,
      );
    }

    const count = await this.detailRepo.count({
      where: { tenantId, sessionId },
    });
    if (count === 0) {
      throw new BusinessException("Handover session has no shipments");
    }

    session.status = NSOutbound.EHandoverStatus.COMPLETED;
    session.completedAt = new Date();
    await this.sessionRepo.save(session);

    await this.outboxService.enqueue({
      eventName: "handover.completed",
      idempotencyKey: `handover.completed:${session.id}`,
      tenantId,
      payload: {
        sessionId: session.id,
        warehouseId: session.warehouseId,
        carrierId: session.carrierId ?? null,
        tenantId,
        shipmentCount: count,
      },
    });

    return this.detail(sessionId);
  }

  /** Carrier reject: reverse-ship container and mark handover detail. */
  @Transactional()
  async rejectContainer(sessionId: string, dto: RejectHandoverContainerDto) {
    const tenantId = clientSessionContext.tenantId;
    const session = await this.findSessionOrFail(sessionId);
    if (session.status !== NSOutbound.EHandoverStatus.IN_PROGRESS) {
      throw new BusinessException(
        `Cannot reject in handover status ${session.status}`,
      );
    }

    const container = await this.containerRepo.findOne({
      where: { id: dto.containerId, tenantId },
    });
    if (!container) throw new BusinessException("Container not found");
    if (container.warehouseId !== session.warehouseId) {
      throw new BusinessException("Container warehouse mismatch");
    }

    const detail = await this.detailRepo.findOne({
      where: { tenantId, sessionId, containerId: container.id },
    });
    if (!detail) {
      throw new BusinessException("Container not on this handover session");
    }
    if (detail.rejectedAt) {
      throw new BusinessException("Container already rejected on session");
    }

    await this.outboundService.reverseShipContainer(container.id!, {
      returnLocationId: dto.returnLocationId,
      reason: dto.reason,
    });

    detail.rejectedAt = new Date();
    detail.rejectReason = dto.reason ?? null;
    await this.detailRepo.save(detail);

    await this.outboxService.enqueue({
      eventName: "handover.carrier_rejected",
      idempotencyKey: `handover.carrier_rejected:${session.id}:${container.id}`,
      tenantId,
      payload: {
        sessionId: session.id,
        warehouseId: session.warehouseId,
        tenantId,
        containerId: container.id,
        outboundId: container.outboundId,
        reason: dto.reason ?? null,
      },
    });

    return this.detail(sessionId);
  }

  private async findSessionOrFail(id: string) {
    const tenantId = clientSessionContext.tenantId;
    const session = await this.sessionRepo.findOne({
      where: { id, tenantId },
    });
    if (!session) throw new BusinessException("Handover session not found");
    assertWarehouseAccess(session.warehouseId);
    return session;
  }
}
