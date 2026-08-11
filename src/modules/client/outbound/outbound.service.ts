import { Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { In, MoreThan } from "typeorm";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import { NSInventory, NSLocation, NSNumbering, NSOutbound } from "~/common/enums";
import {
  CustomerRepo,
  InventoryAllocationRepo,
  InventoryRepo,
  LocationRepo,
  OutboundItemRepo,
  OutboundRepo,
  PackRepo,
  PickTaskRepo,
  ProductRepo,
  UomRepo,
  WarehouseRepo,
} from "~/domains/primary";
import { InventoryEntity } from "~/domains/primary/inventory/inventory.entity";
import { OutboundEntity } from "~/domains/primary/outbound/outbound.entity";
import { OutboxService } from "~/modules/outbox/outbox.service";
import { clientSessionContext } from "../client-session.context";
import {
  applyWarehouseScopeToWhere,
  assertWarehouseAccess,
} from "../@utils/warehouse-scope.util";
import { InventoryService } from "../inventory/inventory.service";
import { NumberingConfigService } from "../numbering-config/numbering-config.service";
import {
  ConfirmPickDto,
  CreateOutboundDto,
  ListOutboundDto,
  PackOutboundDto,
} from "./dto";

@Injectable()
export class OutboundService {
  constructor(
    @InjectRepo(OutboundRepo) private readonly outboundRepo: OutboundRepo,
    @InjectRepo(OutboundItemRepo)
    private readonly outboundItemRepo: OutboundItemRepo,
    @InjectRepo(InventoryAllocationRepo)
    private readonly allocationRepo: InventoryAllocationRepo,
    @InjectRepo(PickTaskRepo) private readonly pickTaskRepo: PickTaskRepo,
    @InjectRepo(PackRepo) private readonly packRepo: PackRepo,
    @InjectRepo(WarehouseRepo) private readonly warehouseRepo: WarehouseRepo,
    @InjectRepo(CustomerRepo) private readonly customerRepo: CustomerRepo,
    @InjectRepo(ProductRepo) private readonly productRepo: ProductRepo,
    @InjectRepo(UomRepo) private readonly uomRepo: UomRepo,
    @InjectRepo(LocationRepo) private readonly locationRepo: LocationRepo,
    @InjectRepo(InventoryRepo) private readonly inventoryRepo: InventoryRepo,
    private readonly inventoryService: InventoryService,
    private readonly numberingConfigService: NumberingConfigService,
    private readonly eventEmitter: EventEmitter2,
    private readonly outboxService: OutboxService,
  ) {}

  async list(params: ListOutboundDto) {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };
    if (params.warehouseId) where.warehouseId = params.warehouseId;
    if (params.status) where.status = params.status;
    applyWarehouseScopeToWhere(where);

    return this.outboundRepo.findPagination(
      { where, order: { createdDate: "DESC" } },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );
  }

  async detail(id: string) {
    return this.findOutboundOrFail(id, {
      items: { product: true, uom: true },
      customer: true,
      warehouse: true,
    });
  }

  @Transactional()
  async create(dto: CreateOutboundDto) {
    const tenantId = clientSessionContext.tenantId;
    assertWarehouseAccess(dto.warehouseId);

    const warehouse = await this.warehouseRepo.findOne({
      where: { id: dto.warehouseId, tenantId },
    });
    if (!warehouse) throw new BusinessException("Warehouse not found");

    if (dto.customerId) {
      const customer = await this.customerRepo.findOne({
        where: { id: dto.customerId, tenantId },
      });
      if (!customer) throw new BusinessException("Customer not found");
    }

    const referenceNumber =
      dto.referenceNumber?.trim() ||
      (await this.numberingConfigService.nextReference(
        NSNumbering.EEntityType.OUTBOUND,
        dto.warehouseId,
      ));

    const existing = await this.outboundRepo.findOne({
      where: {
        tenantId,
        warehouseId: dto.warehouseId,
        referenceNumber,
      },
    });
    if (existing) {
      throw new BusinessException(
        "Reference number already exists in this warehouse",
      );
    }

    for (const item of dto.items) {
      const product = await this.productRepo.findOne({
        where: { id: item.productId, tenantId },
      });
      if (!product) throw new BusinessException("Product not found");
      const uom = await this.uomRepo.findOne({
        where: { id: item.uomId, tenantId },
      });
      if (!uom) throw new BusinessException("UOM not found");
    }

    const outbound = await this.outboundRepo.save(
      this.outboundRepo.create({
        tenantId,
        referenceNumber,
        warehouseId: dto.warehouseId,
        customerId: dto.customerId ?? null,
        requestedShipDate: dto.requestedShipDate ?? null,
        note: dto.note ?? null,
        status: NSOutbound.EOutboundStatus.PENDING,
      }),
    );

    const items = await Promise.all(
      dto.items.map((item) =>
        this.outboundItemRepo.save(
          this.outboundItemRepo.create({
            tenantId,
            outboundId: outbound.id,
            productId: item.productId,
            uomId: item.uomId,
            requestedQuantity: item.requestedQuantity,
            allocatedQuantity: 0,
            pickedQuantity: 0,
            shippedQuantity: 0,
          }),
        ),
      ),
    );

    return { ...outbound, items };
  }

  /** Soft-reserve GOOD STORAGE stock FIFO (createdDate ASC). No oversell. */
  @Transactional()
  async allocate(id: string) {
    const outbound = await this.findOutboundOrFail(id, { items: true });
    if (outbound.status !== NSOutbound.EOutboundStatus.PENDING) {
      throw new BusinessException(
        `Cannot allocate in status ${outbound.status}`,
      );
    }

    const tenantId = clientSessionContext.tenantId;

    for (const item of outbound.items ?? []) {
      let remaining = item.requestedQuantity - item.allocatedQuantity;
      if (remaining <= 0) continue;

      const candidates = await this.findFifoStorageBalances(
        outbound.warehouseId,
        item.productId,
      );

      for (const balance of candidates) {
        if (remaining <= 0) break;
        const reserved = await this.reservedQty(balance.id!);
        const available = balance.quantity - reserved;
        if (available <= 0) continue;

        const take = Math.min(available, remaining);
        await this.allocationRepo.save(
          this.allocationRepo.create({
            tenantId,
            outboundId: outbound.id,
            outboundItemId: item.id,
            inventoryId: balance.id,
            locationId: balance.locationId,
            lpnId: balance.lpnId ?? null,
            quantity: take,
            status: NSOutbound.EAllocationStatus.ALLOCATED,
          }),
        );

        remaining -= take;
        item.allocatedQuantity += take;
      }

      if (remaining > 0) {
        throw new BusinessException(
          `Insufficient stock to allocate product ${item.productId} (short ${remaining})`,
        );
      }
      await this.outboundItemRepo.save(item);
    }

    outbound.status = NSOutbound.EOutboundStatus.ALLOCATED;
    await this.outboundRepo.save(outbound);
    return this.detail(id);
  }

  @Transactional()
  async deallocate(id: string) {
    const outbound = await this.findOutboundOrFail(id, { items: true });
    if (outbound.status !== NSOutbound.EOutboundStatus.ALLOCATED) {
      throw new BusinessException(
        `Cannot deallocate in status ${outbound.status}`,
      );
    }

    const allocations = await this.allocationRepo.find({
      where: {
        tenantId: clientSessionContext.tenantId,
        outboundId: outbound.id,
        status: NSOutbound.EAllocationStatus.ALLOCATED,
      },
    });

    for (const allocation of allocations) {
      allocation.status = NSOutbound.EAllocationStatus.RELEASED;
      await this.allocationRepo.save(allocation);
    }

    for (const item of outbound.items ?? []) {
      item.allocatedQuantity = 0;
      await this.outboundItemRepo.save(item);
    }

    outbound.status = NSOutbound.EOutboundStatus.PENDING;
    await this.outboundRepo.save(outbound);
    return this.detail(id);
  }

  /** Move allocated stock STORAGE → STAGING; creates pick tasks. */
  @Transactional()
  async pick(id: string, dto: ConfirmPickDto = {}) {
    const outbound = await this.findOutboundOrFail(id);
    if (outbound.status !== NSOutbound.EOutboundStatus.ALLOCATED) {
      throw new BusinessException(`Cannot pick in status ${outbound.status}`);
    }

    const staging = await this.resolveStagingLocation(
      outbound.warehouseId,
      dto.stagingLocationId,
    );

    const where: Record<string, unknown> = {
      tenantId: clientSessionContext.tenantId,
      outboundId: outbound.id,
      status: NSOutbound.EAllocationStatus.ALLOCATED,
    };
    if (dto.allocationId) where.id = dto.allocationId;

    const allocations = await this.allocationRepo.find({ where });
    if (allocations.length === 0) {
      throw new BusinessException("No ALLOCATED lines to pick");
    }

    for (const allocation of allocations) {
      const { target } = await this.inventoryService.move({
        inventoryId: allocation.inventoryId,
        toLocationId: staging.id!,
        quantity: allocation.quantity,
        notes: `OUTBOUND_PICK:${outbound.id}`,
      });

      await this.pickTaskRepo.save(
        this.pickTaskRepo.create({
          tenantId: clientSessionContext.tenantId,
          outboundId: outbound.id,
          allocationId: allocation.id,
          fromLocationId: allocation.locationId,
          toLocationId: staging.id,
          quantity: allocation.quantity,
          status: NSOutbound.EPickTaskStatus.COMPLETED,
        }),
      );

      allocation.inventoryId = target.id!;
      allocation.locationId = staging.id!;
      allocation.status = NSOutbound.EAllocationStatus.PICKED;
      await this.allocationRepo.save(allocation);

      const item = await this.outboundItemRepo.findOne({
        where: {
          id: allocation.outboundItemId,
          tenantId: clientSessionContext.tenantId,
        },
      });
      if (item) {
        item.pickedQuantity += allocation.quantity;
        await this.outboundItemRepo.save(item);
      }
    }

    const pending = await this.allocationRepo.count({
      where: {
        tenantId: clientSessionContext.tenantId,
        outboundId: outbound.id,
        status: NSOutbound.EAllocationStatus.ALLOCATED,
      },
    });

    if (pending === 0) {
      outbound.status = NSOutbound.EOutboundStatus.PICKED;
      await this.outboundRepo.save(outbound);
      await this.outboxService.enqueue({
        eventName: "picking.completed",
        idempotencyKey: `picking.completed:${outbound.id}`,
        tenantId: outbound.tenantId,
        payload: {
          outboundId: outbound.id,
          warehouseId: outbound.warehouseId,
          tenantId: outbound.tenantId,
        },
      });
    }

    return this.detail(id);
  }

  @Transactional()
  async pack(id: string, dto: PackOutboundDto = {}) {
    const outbound = await this.findOutboundOrFail(id);
    if (outbound.status !== NSOutbound.EOutboundStatus.PICKED) {
      throw new BusinessException(`Cannot pack in status ${outbound.status}`);
    }

    await this.packRepo.save(
      this.packRepo.create({
        tenantId: clientSessionContext.tenantId,
        outboundId: outbound.id,
        status: NSOutbound.EPackStatus.COMPLETED,
        packageCount: dto.packageCount ?? 1,
        packedAt: new Date(),
      }),
    );

    outbound.status = NSOutbound.EOutboundStatus.PACKED;
    await this.outboundRepo.save(outbound);
    return this.detail(id);
  }

  /** Deduct staging stock for picked allocations; ship only when PACKED. */
  @Transactional()
  async ship(id: string) {
    const outbound = await this.findOutboundOrFail(id);
    if (outbound.status !== NSOutbound.EOutboundStatus.PACKED) {
      throw new BusinessException(`Cannot ship in status ${outbound.status}`);
    }

    const allocations = await this.allocationRepo.find({
      where: {
        tenantId: clientSessionContext.tenantId,
        outboundId: outbound.id,
        status: NSOutbound.EAllocationStatus.PICKED,
      },
    });
    if (allocations.length === 0) {
      throw new BusinessException("No picked allocations to ship");
    }

    for (const allocation of allocations) {
      await this.inventoryService.adjust({
        inventoryId: allocation.inventoryId,
        delta: -allocation.quantity,
        notes: `OUTBOUND_SHIP:${outbound.id}`,
      });

      const item = await this.outboundItemRepo.findOne({
        where: {
          id: allocation.outboundItemId,
          tenantId: clientSessionContext.tenantId,
        },
      });
      if (item) {
        item.shippedQuantity += allocation.quantity;
        await this.outboundItemRepo.save(item);
      }
    }

    outbound.status = NSOutbound.EOutboundStatus.SHIPPED;
    outbound.shippedDate = new Date();
    await this.outboundRepo.save(outbound);

    await this.outboxService.enqueue({
      eventName: "outbound.shipped",
      idempotencyKey: `outbound.shipped:${outbound.id}`,
      tenantId: outbound.tenantId,
      payload: {
        outboundId: outbound.id,
        warehouseId: outbound.warehouseId,
        tenantId: outbound.tenantId,
      },
    });

    outbound.status = NSOutbound.EOutboundStatus.COMPLETED;
    await this.outboundRepo.save(outbound);

    return this.detail(id);
  }

  @Transactional()
  async cancel(id: string) {
    const outbound = await this.findOutboundOrFail(id, { items: true });
    if (
      outbound.status !== NSOutbound.EOutboundStatus.PENDING &&
      outbound.status !== NSOutbound.EOutboundStatus.ALLOCATED
    ) {
      throw new BusinessException(
        `Cannot cancel outbound in status ${outbound.status}`,
      );
    }

    if (outbound.status === NSOutbound.EOutboundStatus.ALLOCATED) {
      const allocations = await this.allocationRepo.find({
        where: {
          tenantId: clientSessionContext.tenantId,
          outboundId: outbound.id,
          status: NSOutbound.EAllocationStatus.ALLOCATED,
        },
      });
      for (const allocation of allocations) {
        allocation.status = NSOutbound.EAllocationStatus.RELEASED;
        await this.allocationRepo.save(allocation);
      }
      for (const item of outbound.items ?? []) {
        item.allocatedQuantity = 0;
        await this.outboundItemRepo.save(item);
      }
    }

    outbound.status = NSOutbound.EOutboundStatus.CANCELLED;
    return this.outboundRepo.save(outbound);
  }

  private async findFifoStorageBalances(
    warehouseId: string,
    productId: string,
  ): Promise<InventoryEntity[]> {
    const tenantId = clientSessionContext.tenantId;
    const storageLocations = await this.locationRepo.find({
      where: {
        tenantId,
        warehouseId,
        locationType: NSLocation.ELocationType.STORAGE,
        status: NSLocation.EStatus.ACTIVE,
      },
    });
    if (storageLocations.length === 0) {
      throw new BusinessException("No STORAGE locations in warehouse");
    }

    const locationIds = storageLocations.map((loc) => loc.id!);
    return this.inventoryRepo.find({
      where: {
        tenantId,
        warehouseId,
        productId,
        inventoryStatus: NSInventory.EStatus.GOOD,
        locationId: In(locationIds),
        quantity: MoreThan(0),
      } as any,
      order: { createdDate: "ASC", expiryDate: "ASC" },
    });
  }

  private async reservedQty(inventoryId: string): Promise<number> {
    const rows = await this.allocationRepo.find({
      where: {
        tenantId: clientSessionContext.tenantId,
        inventoryId,
        status: NSOutbound.EAllocationStatus.ALLOCATED,
      },
    });
    return rows.reduce((sum, row) => sum + row.quantity, 0);
  }

  private async findOutboundOrFail(
    id: string,
    relations?: Record<string, unknown>,
  ): Promise<OutboundEntity> {
    const tenantId = clientSessionContext.tenantId;
    const outbound = await this.outboundRepo.findOne({
      where: { id, tenantId },
      relations,
    });
    if (!outbound) throw new BusinessException("Outbound not found");
    assertWarehouseAccess(outbound.warehouseId);
    return outbound;
  }

  private async resolveStagingLocation(
    warehouseId: string,
    stagingLocationId?: string,
  ) {
    const tenantId = clientSessionContext.tenantId;
    if (stagingLocationId) {
      const location = await this.locationRepo.findOne({
        where: { id: stagingLocationId, tenantId },
      });
      if (!location) throw new BusinessException("Staging location not found");
      assertWarehouseAccess(location.warehouseId);
      if (location.warehouseId !== warehouseId) {
        throw new BusinessException("Staging location warehouse mismatch");
      }
      if (location.locationType !== NSLocation.ELocationType.STAGING) {
        throw new BusinessException("Location must be STAGING");
      }
      return location;
    }

    const staging = await this.locationRepo.findOne({
      where: {
        tenantId,
        warehouseId,
        locationType: NSLocation.ELocationType.STAGING,
        status: NSLocation.EStatus.ACTIVE,
      },
    });
    if (!staging) {
      throw new BusinessException(
        "No STAGING location found in warehouse; create one or pass stagingLocationId",
      );
    }
    return staging;
  }
}
