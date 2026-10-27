import { Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { In, IsNull, MoreThan } from "typeorm";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import {
  NSInventory,
  NSLocation,
  NSNumbering,
  NSOutbound,
} from "~/common/enums";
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
  AllocateOutboundDto,
  ConfirmPickDto,
  CreateOutboundDto,
  ListOutboundDto,
  PackOutboundDto,
  ShipOutboundDto,
  ReverseShipContainerDto,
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
    @InjectRepo(PackItemRepo) private readonly packItemRepo: PackItemRepo,
    @InjectRepo(ContainerRepo) private readonly containerRepo: ContainerRepo,
    @InjectRepo(ShipmentRepo) private readonly shipmentRepo: ShipmentRepo,
    @InjectRepo(CarrierRepo) private readonly carrierRepo: CarrierRepo,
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
      {
        where,
        relations: { warehouse: true, customer: true, wave: true },
        order: { createdDate: "DESC" },
      },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );
  }

  async detail(id: string) {
    return this.findOutboundOrFail(id, {
      items: { product: true, uom: true },
      customer: true,
      warehouse: true,
      wave: true,
    });
  }

  async getAllocations(id: string) {
    const outbound = await this.findOutboundOrFail(id);
    return this.allocationRepo.find({
      where: {
        tenantId: clientSessionContext.tenantId,
        outboundId: outbound.id,
      },
      relations: {
        location: true,
        inventory: { product: true },
        outboundItem: { product: true, uom: true },
        lpn: true,
      },
      order: { createdDate: "ASC" },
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
            backorderQuantity: 0,
          }),
        ),
      ),
    );

    return { ...outbound, items };
  }

  /** Soft-reserve GOOD STORAGE stock (FIFO or FEFO). Optional short-allocate / re-allocate. */
  @Transactional()
  async allocate(id: string, dto: AllocateOutboundDto = {}) {
    const outbound = await this.findOutboundOrFail(id, { items: true });
    const allocatable = [
      NSOutbound.EOutboundStatus.PENDING,
      NSOutbound.EOutboundStatus.PARTIALLY_ALLOCATED,
      NSOutbound.EOutboundStatus.BACKORDER,
    ];
    if (!allocatable.includes(outbound.status)) {
      throw new BusinessException(
        `Cannot allocate in status ${outbound.status}`,
      );
    }

    const tenantId = clientSessionContext.tenantId;
    const strategy = dto.strategy ?? NSOutbound.EAllocationLogic.FIFO;
    const allowPartial =
      dto.allowPartial === true ||
      outbound.status === NSOutbound.EOutboundStatus.PARTIALLY_ALLOCATED ||
      outbound.status === NSOutbound.EOutboundStatus.BACKORDER;
    let totalAllocated = 0;

    for (const item of outbound.items ?? []) {
      let remaining =
        outbound.status === NSOutbound.EOutboundStatus.BACKORDER
          ? (item.backorderQuantity ?? 0) > 0
            ? item.backorderQuantity!
            : item.requestedQuantity - item.allocatedQuantity
          : item.requestedQuantity -
            item.allocatedQuantity -
            (item.backorderQuantity ?? 0);
      if (remaining <= 0) continue;

      const candidates = await this.findAllocatableBalances(
        outbound.warehouseId,
        item.productId,
        strategy,
      );

      for (const balance of candidates) {
        if (remaining <= 0) break;
        const locked = await this.inventoryRepo.findOne({
          where: { id: balance.id, tenantId },
          lock: { mode: "pessimistic_write" },
        });
        if (!locked) continue;

        const reserved = await this.reservedQty(locked.id!);
        const available = locked.quantity - reserved;
        if (available <= 0) continue;

        const take = Math.min(available, remaining);
        await this.allocationRepo.save(
          this.allocationRepo.create({
            tenantId,
            outboundId: outbound.id,
            outboundItemId: item.id,
            inventoryId: locked.id,
            locationId: locked.locationId,
            lpnId: locked.lpnId ?? null,
            quantity: take,
            status: NSOutbound.EAllocationStatus.ALLOCATED,
          }),
        );

        remaining -= take;
        item.allocatedQuantity += take;
        if (item.backorderQuantity && item.backorderQuantity > 0) {
          item.backorderQuantity = Math.max(0, item.backorderQuantity - take);
        }
        totalAllocated += take;
      }

      if (remaining > 0 && !allowPartial) {
        throw new BusinessException(
          `Insufficient stock to allocate product ${item.productId} (short ${remaining})`,
        );
      }
      await this.outboundItemRepo.save(item);
    }

    if (totalAllocated === 0) {
      throw new BusinessException("No stock available to allocate");
    }

    outbound.status = this.resolveAllocationStatus(outbound.items ?? []);
    await this.outboundRepo.save(outbound);
    return this.detail(id);
  }

  @Transactional()
  async deallocate(id: string) {
    const outbound = await this.findOutboundOrFail(id, { items: true });
    if (
      outbound.status !== NSOutbound.EOutboundStatus.ALLOCATED &&
      outbound.status !== NSOutbound.EOutboundStatus.PARTIALLY_ALLOCATED
    ) {
      throw new BusinessException(
        `Cannot deallocate in status ${outbound.status}`,
      );
    }

    const hasPicked = (outbound.items ?? []).some(
      (item) => item.pickedQuantity > 0,
    );
    if (hasPicked) {
      throw new BusinessException(
        "Cannot deallocate after pick has started; cancel remaining allocations via pick/backorder flow",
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
      item.backorderQuantity = 0;
      await this.outboundItemRepo.save(item);
    }

    outbound.status = NSOutbound.EOutboundStatus.PENDING;
    await this.outboundRepo.save(outbound);
    return this.detail(id);
  }

  /** Move allocated stock STORAGE → STAGING; short-pick may reallocate or backorder. */
  @Transactional()
  async pick(id: string, dto: ConfirmPickDto = {}) {
    const outbound = await this.findOutboundOrFail(id, { items: true });
    if (
      outbound.status !== NSOutbound.EOutboundStatus.ALLOCATED &&
      outbound.status !== NSOutbound.EOutboundStatus.PARTIALLY_ALLOCATED
    ) {
      throw new BusinessException(`Cannot pick in status ${outbound.status}`);
    }

    if (dto.quantity != null && !dto.allocationId) {
      throw new BusinessException(
        "quantity requires allocationId for short-pick",
      );
    }

    const onShort =
      dto.onShort ?? NSOutbound.EShortPickAction.REALLOCATE;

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

    const allocations = await this.allocationRepo.find({
      where,
      lock: { mode: "pessimistic_write" },
      order: { createdDate: "ASC" },
    });
    if (allocations.length === 0) {
      throw new BusinessException("No ALLOCATED lines to pick");
    }

    let anyShort = false;
    let totalShortfall = 0;
    const shortfallByItem = new Map<string, number>();

    for (const allocation of allocations) {
      const originalQty = allocation.quantity;
      const pickQty = dto.quantity ?? allocation.quantity;
      if (pickQty > allocation.quantity) {
        throw new BusinessException(
          `Pick qty ${pickQty} exceeds allocated ${allocation.quantity}`,
        );
      }
      const shortfall = originalQty - pickQty;
      const isShort = shortfall > 0;
      if (isShort) {
        anyShort = true;
        totalShortfall += shortfall;
        shortfallByItem.set(
          allocation.outboundItemId,
          (shortfallByItem.get(allocation.outboundItemId) ?? 0) + shortfall,
        );
      }

      allocation.quantity = pickQty;

      const { target } = await this.inventoryService.move(
        {
          inventoryId: allocation.inventoryId,
          toLocationId: staging.id!,
          quantity: pickQty,
          notes: `OUTBOUND_PICK:${outbound.id}`,
        },
        { consumeReserved: true },
      );

      const pendingTask = await this.pickTaskRepo.findOne({
        where: {
          tenantId: clientSessionContext.tenantId,
          allocationId: allocation.id,
          status: NSOutbound.EPickTaskStatus.PENDING,
        },
      });
      const taskStatus = isShort
        ? NSOutbound.EPickTaskStatus.SHORT_PICKED
        : NSOutbound.EPickTaskStatus.COMPLETED;
      if (pendingTask) {
        pendingTask.quantity = pickQty;
        pendingTask.toLocationId = staging.id!;
        pendingTask.status = taskStatus;
        await this.pickTaskRepo.save(pendingTask);
      } else {
        await this.pickTaskRepo.save(
          this.pickTaskRepo.create({
            tenantId: clientSessionContext.tenantId,
            outboundId: outbound.id,
            allocationId: allocation.id,
            fromLocationId: allocation.locationId,
            toLocationId: staging.id,
            quantity: pickQty,
            status: taskStatus,
          }),
        );
      }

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
        item.pickedQuantity += pickQty;
        if (shortfall > 0) {
          item.allocatedQuantity = Math.max(
            0,
            item.allocatedQuantity - shortfall,
          );
          if (onShort === NSOutbound.EShortPickAction.BACKORDER) {
            item.backorderQuantity =
              (item.backorderQuantity ?? 0) + shortfall;
          }
        }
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

    if (pending > 0) {
      outbound.status = this.resolveAllocationStatus(
        await this.reloadItems(outbound.id!),
      );
      await this.outboundRepo.save(outbound);
      return this.detail(id);
    }

    // No ALLOCATED lines left — resolve shortfall / complete pick
    if (anyShort && onShort === NSOutbound.EShortPickAction.REALLOCATE) {
      const reallocated = await this.softReserveShortfall(
        outbound,
        shortfallByItem,
      );
      if (reallocated > 0) {
        await this.outboxService.enqueue({
          eventName: "picking.short_picked",
          idempotencyKey: `picking.short_picked:${outbound.id}:reallocate`,
          tenantId: outbound.tenantId,
          payload: {
            outboundId: outbound.id,
            warehouseId: outbound.warehouseId,
            tenantId: outbound.tenantId,
            action: NSOutbound.EShortPickAction.REALLOCATE,
            shortfall: totalShortfall,
            reallocated,
          },
        });
        return this.detail(id);
      }
      // No stock to reallocate → treat remaining gap as backorder on items
      await this.markUnfilledAsBackorder(outbound.id!);
    } else {
      // Whenever all allocations are picked, record any remaining unfilled gap as backorder
      await this.markUnfilledAsBackorder(outbound.id!);
    }

    const items = await this.reloadItems(outbound.id!);
    const hasBackorder = items.some((row) => (row.backorderQuantity ?? 0) > 0);

    // Pick wave done for current allocations — pack may proceed on picked qty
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
        shortPicked: anyShort,
        backordered: hasBackorder,
      },
    });
    if (anyShort) {
      await this.outboxService.enqueue({
        eventName: "picking.short_picked",
        idempotencyKey: `picking.short_picked:${outbound.id}`,
        tenantId: outbound.tenantId,
        payload: {
          outboundId: outbound.id,
          warehouseId: outbound.warehouseId,
          tenantId: outbound.tenantId,
          action: onShort,
          shortfall: totalShortfall,
          reallocated: 0,
        },
      });
    }

    return this.detail(id);
  }

  /**
   * Record pack contents + create ship container; stamp staging stock
   * onto container grain (pack-driven ship source of truth).
   */
  @Transactional()
  async pack(id: string, dto: PackOutboundDto = {}) {
    const outbound = await this.findOutboundOrFail(id, { items: true });

    if (
      outbound.status === NSOutbound.EOutboundStatus.SHIPPED ||
      outbound.status === NSOutbound.EOutboundStatus.COMPLETED
    ) {
      return this.detail(id);
    }

    if (
      outbound.status !== NSOutbound.EOutboundStatus.PICKED &&
      outbound.status !== NSOutbound.EOutboundStatus.PACKED
    ) {
      throw new BusinessException(`Cannot pack in status ${outbound.status}`);
    }

    const tenantId = clientSessionContext.tenantId;

    let pack = await this.packRepo.findOne({
      where: { tenantId, outboundId: outbound.id },
    });
    if (!pack) {
      pack = await this.packRepo.save(
        this.packRepo.create({
          tenantId,
          outboundId: outbound.id,
          status: NSOutbound.EPackStatus.COMPLETED,
          packageCount: 0,
          packedAt: new Date(),
        }),
      );
    }

    const existingPackItems = await this.packItemRepo.find({
      where: { tenantId, packId: pack.id },
    });
    const alreadyPackedByItem = new Map<string, number>();
    for (const row of existingPackItems) {
      alreadyPackedByItem.set(
        row.outboundItemId,
        (alreadyPackedByItem.get(row.outboundItemId) ?? 0) + row.quantity,
      );
    }

    const pickedAllocations = await this.allocationRepo.find({
      where: {
        tenantId,
        outboundId: outbound.id,
        status: NSOutbound.EAllocationStatus.PICKED,
      },
    });
    if (pickedAllocations.length === 0) {
      throw new BusinessException("No PICKED allocations to pack");
    }

    let lines = dto.items;
    if (!lines?.length) {
      const byItem = new Map<string, number>();
      for (const item of outbound.items ?? []) {
        if (!item.id || item.pickedQuantity <= 0) continue;
        const remaining =
          item.pickedQuantity - (alreadyPackedByItem.get(item.id) ?? 0);
        if (remaining > 0) {
          byItem.set(item.id, remaining);
        }
      }
      lines = [...byItem.entries()].map(([outboundItemId, quantity]) => ({
        outboundItemId,
        quantity,
      }));
    }

    if (!lines.length) {
      return this.detail(id);
    }

    this.assertPackLinesWithinRemaining(
      outbound.items ?? [],
      lines,
      alreadyPackedByItem,
    );

    const containerCount = await this.containerRepo.count({
      where: { tenantId, outboundId: outbound.id },
    });
    const barcode = `CNT-${outbound.referenceNumber}-${outbound.id!.slice(0, 8).toUpperCase()}-${String(containerCount + 1).padStart(2, "0")}`;
    const container = await this.containerRepo.save(
      this.containerRepo.create({
        tenantId,
        barcode,
        warehouseId: outbound.warehouseId,
        outboundId: outbound.id,
        packId: pack.id,
        status: NSOutbound.EContainerStatus.ACTIVE,
      }),
    );

    for (const line of lines) {
      const item = (outbound.items ?? []).find(
        (row) => row.id === line.outboundItemId,
      )!;
      await this.packItemRepo.save(
        this.packItemRepo.create({
          tenantId,
          packId: pack.id,
          containerId: container.id,
          outboundItemId: item.id,
          productId: item.productId,
          quantity: line.quantity,
          batchNumber: line.batchNumber ?? null,
          expiryDate: line.expiryDate ?? null,
        }),
      );
    }

    await this.stampPackAllocations(
      pickedAllocations,
      lines,
      container.id!,
      outbound.id!,
    );

    pack.packageCount = (pack.packageCount ?? 0) + 1;
    await this.packRepo.save(pack);

    if (outbound.status === NSOutbound.EOutboundStatus.PICKED) {
      outbound.status = NSOutbound.EOutboundStatus.PACKED;
      await this.outboundRepo.save(outbound);
    }

    return this.detail(id);
  }

  /** Deduct container-stamped staging stock; create shipment; complete outbound. */
  @Transactional()
  async ship(id: string, dto: ShipOutboundDto = {}) {
    const outbound = await this.findOutboundOrFail(id);

    if (
      outbound.status === NSOutbound.EOutboundStatus.SHIPPED ||
      outbound.status === NSOutbound.EOutboundStatus.COMPLETED
    ) {
      return this.detail(id);
    }

    const tenantId = clientSessionContext.tenantId;

    if (dto.containerIds?.length) {
      const requested = await this.containerRepo.find({
        where: {
          tenantId,
          outboundId: outbound.id,
          id: In(dto.containerIds),
        },
      });
      const allShipped =
        requested.length === dto.containerIds.length &&
        requested.every(
          (row) => row.status === NSOutbound.EContainerStatus.SHIPPED,
        );
      if (allShipped) {
        return this.detail(id);
      }
    }

    if (outbound.status !== NSOutbound.EOutboundStatus.PACKED) {
      throw new BusinessException(`Cannot ship in status ${outbound.status}`);
    }

    if (dto.carrierId) {
      const carrier = await this.carrierRepo.findOne({
        where: { id: dto.carrierId, tenantId },
      });
      if (!carrier) throw new BusinessException("Carrier not found");
    }

    const containerWhere: Record<string, unknown> = {
      tenantId,
      outboundId: outbound.id,
      status: NSOutbound.EContainerStatus.ACTIVE,
    };
    if (dto.containerIds?.length) {
      containerWhere.id = In(dto.containerIds);
    }

    const containers = await this.containerRepo.find({ where: containerWhere });
    if (containers.length === 0) {
      throw new BusinessException("No ACTIVE containers to ship");
    }
    if (dto.containerIds?.length && containers.length !== dto.containerIds.length) {
      throw new BusinessException("One or more containers not found or not ACTIVE");
    }

    const containerIds = containers.map((row) => row.id!);
    const balances = await this.inventoryRepo.find({
      where: {
        tenantId,
        warehouseId: outbound.warehouseId,
        containerId: In(containerIds),
      },
    });
    if (balances.length === 0) {
      throw new BusinessException("No container inventory to ship");
    }

    const balanceIds = new Set(balances.map((row) => row.id!));
    const shipAllocations = await this.allocationRepo.find({
      where: {
        tenantId,
        outboundId: outbound.id,
        status: NSOutbound.EAllocationStatus.PICKED,
      },
    });
    const matching = shipAllocations.filter((row) =>
      balanceIds.has(row.inventoryId),
    );
    if (matching.length === 0) {
      throw new BusinessException("No picked allocations linked to containers");
    }

    for (const balance of balances) {
      if (balance.quantity <= 0) continue;
      await this.inventoryService.adjust({
        inventoryId: balance.id!,
        delta: -balance.quantity,
        notes: `OUTBOUND_SHIP:${outbound.id}`,
      });
    }

    const shippedByItem = new Map<string, number>();
    let shippedQuantity = 0;
    for (const allocation of matching) {
      allocation.status = NSOutbound.EAllocationStatus.SHIPPED;
      await this.allocationRepo.save(allocation);
      shippedQuantity += allocation.quantity;
      shippedByItem.set(
        allocation.outboundItemId,
        (shippedByItem.get(allocation.outboundItemId) ?? 0) +
          allocation.quantity,
      );
    }

    for (const [outboundItemId, qty] of shippedByItem) {
      const item = await this.outboundItemRepo.findOne({
        where: { id: outboundItemId, tenantId },
      });
      if (item) {
        item.shippedQuantity += qty;
        await this.outboundItemRepo.save(item);
      }
    }

    const shipment = await this.shipmentRepo.save(
      this.shipmentRepo.create({
        tenantId,
        outboundId: outbound.id,
        warehouseId: outbound.warehouseId,
        carrierId: dto.carrierId ?? null,
        trackingNumber: dto.trackingNumber ?? null,
        status: NSOutbound.EShipmentStatus.DISPATCHED,
        shippedAt: new Date(),
      }),
    );

    for (const container of containers) {
      container.status = NSOutbound.EContainerStatus.SHIPPED;
      container.shipmentId = shipment.id;
      await this.containerRepo.save(container);
    }

    const remaining = await this.containerRepo.count({
      where: {
        tenantId,
        outboundId: outbound.id,
        status: NSOutbound.EContainerStatus.ACTIVE,
      },
    });

    outbound.status =
      remaining > 0
        ? NSOutbound.EOutboundStatus.PACKED
        : NSOutbound.EOutboundStatus.SHIPPED;
    if (remaining === 0) {
      outbound.shippedDate = new Date();
    }
    await this.outboundRepo.save(outbound);

    await this.outboxService.enqueue({
      eventName: "outbound.shipped",
      idempotencyKey: `outbound.shipped:${outbound.id}:${shipment.id}`,
      tenantId: outbound.tenantId,
      payload: {
        outboundId: outbound.id,
        shipmentId: shipment.id,
        warehouseId: outbound.warehouseId,
        tenantId: outbound.tenantId,
        carrierId: dto.carrierId ?? null,
        trackingNumber: dto.trackingNumber ?? null,
        containerIds,
        quantity: shippedQuantity,
      },
    });

    if (remaining === 0) {
      const items = await this.reloadItems(outbound.id!);
      const hasBackorder = items.some((row) => (row.backorderQuantity ?? 0) > 0);
      outbound.status = hasBackorder
        ? NSOutbound.EOutboundStatus.BACKORDER
        : NSOutbound.EOutboundStatus.COMPLETED;
      await this.outboundRepo.save(outbound);
    }

    return this.detail(id);
  }

  /**
   * Return-to-stock: reverse a SHIPPED container back to staging inventory.
   * Used for carrier reject / post-ship cancellation of a single container.
   */
  @Transactional()
  async reverseShipContainer(
    containerId: string,
    dto: ReverseShipContainerDto = {},
  ) {
    const tenantId = clientSessionContext.tenantId;
    const container = await this.containerRepo.findOne({
      where: { id: containerId, tenantId },
    });
    if (!container) throw new BusinessException("Container not found");
    assertWarehouseAccess(container.warehouseId);

    if (container.status !== NSOutbound.EContainerStatus.SHIPPED) {
      throw new BusinessException(
        `Cannot reverse ship for container in status ${container.status}`,
      );
    }
    if (!container.shipmentId || !container.outboundId) {
      throw new BusinessException("Container has no shipment to reverse");
    }

    const outbound = await this.findOutboundOrFail(container.outboundId);
    const shipment = await this.shipmentRepo.findOne({
      where: { id: container.shipmentId, tenantId },
    });
    if (!shipment) throw new BusinessException("Shipment not found");

    const stagingLocation = await this.resolveStagingLocation(
      outbound.warehouseId,
      dto.returnLocationId,
    );

    const packItems = await this.packItemRepo.find({
      where: { tenantId, containerId: container.id },
    });
    if (packItems.length === 0) {
      throw new BusinessException("No pack lines found for container");
    }

    const stagingInventoryByItem = new Map<string, string>();
    let restoredQuantity = 0;

    for (const line of packItems) {
      const saved = await this.inventoryService.adjust({
        productId: line.productId,
        locationId: stagingLocation.id!,
        delta: line.quantity,
        batchNumber: line.batchNumber ?? undefined,
        expiryDate: line.expiryDate ?? undefined,
        notes: `OUTBOUND_REVERSE:${outbound.id}:${container.id}`,
      });
      stagingInventoryByItem.set(line.outboundItemId, saved.id!);
      restoredQuantity += line.quantity;
    }

    const shippedAllocations = await this.allocationRepo.find({
      where: {
        tenantId,
        outboundId: outbound.id,
        status: NSOutbound.EAllocationStatus.SHIPPED,
      },
    });

    for (const line of packItems) {
      let remaining = line.quantity;
      const candidates = shippedAllocations.filter(
        (row) => row.outboundItemId === line.outboundItemId,
      );
      for (const allocation of candidates) {
        if (remaining <= 0) break;
        const revertQty = Math.min(remaining, allocation.quantity);
        allocation.status = NSOutbound.EAllocationStatus.PICKED;
        allocation.inventoryId =
          stagingInventoryByItem.get(line.outboundItemId) ??
          allocation.inventoryId;
        await this.allocationRepo.save(allocation);
        remaining -= revertQty;
      }
    }

    for (const line of packItems) {
      const item = await this.outboundItemRepo.findOne({
        where: { id: line.outboundItemId, tenantId },
      });
      if (item) {
        item.shippedQuantity = Math.max(0, item.shippedQuantity - line.quantity);
        await this.outboundItemRepo.save(item);
      }
    }

    container.status = NSOutbound.EContainerStatus.ACTIVE;
    container.shipmentId = null;
    await this.containerRepo.save(container);

    const otherShippedOnShipment = await this.containerRepo.count({
      where: {
        tenantId,
        shipmentId: shipment.id,
        status: NSOutbound.EContainerStatus.SHIPPED,
      },
    });
    if (otherShippedOnShipment === 0) {
      shipment.status = NSOutbound.EShipmentStatus.CANCELLED;
      await this.shipmentRepo.save(shipment);
    }

    const activeCount = await this.containerRepo.count({
      where: {
        tenantId,
        outboundId: outbound.id,
        status: NSOutbound.EContainerStatus.ACTIVE,
      },
    });
    const shippedCount = await this.containerRepo.count({
      where: {
        tenantId,
        outboundId: outbound.id,
        status: NSOutbound.EContainerStatus.SHIPPED,
      },
    });

    if (activeCount > 0) {
      outbound.status = NSOutbound.EOutboundStatus.PACKED;
    } else if (shippedCount > 0) {
      outbound.status = NSOutbound.EOutboundStatus.SHIPPED;
    } else {
      outbound.status = NSOutbound.EOutboundStatus.PACKED;
    }
    if (shippedCount === 0) {
      outbound.shippedDate = null;
    }
    await this.outboundRepo.save(outbound);

    await this.outboxService.enqueue({
      eventName: "outbound.reversed",
      idempotencyKey: `outbound.reversed:${container.id}:${shipment.id}`,
      tenantId: outbound.tenantId,
      payload: {
        outboundId: outbound.id,
        containerId: container.id,
        shipmentId: shipment.id,
        warehouseId: outbound.warehouseId,
        tenantId: outbound.tenantId,
        restoredQuantity,
        reason: dto.reason ?? null,
        returnLocationId: stagingLocation.id,
      },
    });

    return this.detail(outbound.id!);
  }

  @Transactional()
  async cancel(id: string) {
    const outbound = await this.findOutboundOrFail(id, { items: true });
    if (
      outbound.status !== NSOutbound.EOutboundStatus.PENDING &&
      outbound.status !== NSOutbound.EOutboundStatus.ALLOCATED &&
      outbound.status !== NSOutbound.EOutboundStatus.PARTIALLY_ALLOCATED
    ) {
      throw new BusinessException(
        `Cannot cancel outbound in status ${outbound.status}`,
      );
    }

    const hasPicked = (outbound.items ?? []).some(
      (item) => item.pickedQuantity > 0,
    );
    if (hasPicked) {
      throw new BusinessException("Cannot cancel after pick has started");
    }

    if (
      outbound.status === NSOutbound.EOutboundStatus.ALLOCATED ||
      outbound.status === NSOutbound.EOutboundStatus.PARTIALLY_ALLOCATED
    ) {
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
        item.backorderQuantity = 0;
        await this.outboundItemRepo.save(item);
      }
    }

    outbound.status = NSOutbound.EOutboundStatus.CANCELLED;
    return this.outboundRepo.save(outbound);
  }

  private assertPackLinesWithinRemaining(
    items: Array<{ id?: string; pickedQuantity: number }>,
    lines: Array<{ outboundItemId: string; quantity: number }>,
    alreadyPackedByItem: Map<string, number>,
  ) {
    const packedThisCall = new Map<string, number>();
    for (const line of lines) {
      if (line.quantity < 1) {
        throw new BusinessException("Pack line quantity must be >= 1");
      }
      packedThisCall.set(
        line.outboundItemId,
        (packedThisCall.get(line.outboundItemId) ?? 0) + line.quantity,
      );
    }

    const itemIds = new Set(
      items.map((row) => row.id).filter((id): id is string => !!id),
    );
    for (const outboundItemId of packedThisCall.keys()) {
      if (!itemIds.has(outboundItemId)) {
        throw new BusinessException(
          `Outbound item not found: ${outboundItemId}`,
        );
      }
    }

    for (const item of items) {
      if (!item.id) continue;
      const packedNow = packedThisCall.get(item.id) ?? 0;
      const packedBefore = alreadyPackedByItem.get(item.id) ?? 0;
      if (item.pickedQuantity <= 0) {
        if (packedNow > 0) {
          throw new BusinessException(
            `Cannot pack item ${item.id}: nothing picked`,
          );
        }
        continue;
      }
      const remaining = item.pickedQuantity - packedBefore;
      if (packedNow > remaining) {
        throw new BusinessException(
          `Pack qty exceeds remaining picked qty for item ${item.id} (packing ${packedNow}, remaining ${remaining})`,
        );
      }
    }
  }

  private async stampPackAllocations(
    pickedAllocations: Array<{
      id?: string;
      outboundItemId: string;
      inventoryId: string;
      quantity: number;
    }>,
    lines: Array<{ outboundItemId: string; quantity: number }>,
    containerId: string,
    outboundId: string,
  ) {
    const needByItem = new Map(
      lines.map((line) => [line.outboundItemId, line.quantity]),
    );

    for (const allocation of pickedAllocations) {
      const need = needByItem.get(allocation.outboundItemId) ?? 0;
      if (need <= 0) continue;

      const packQty = Math.min(need, allocation.quantity);
      const { target } = await this.inventoryService.assignToContainer({
        inventoryId: allocation.inventoryId,
        containerId,
        quantity: packQty,
        notes: `OUTBOUND_PACK:${outboundId}`,
      });

      if (packQty === allocation.quantity) {
        allocation.inventoryId = target.id!;
      } else {
        allocation.quantity -= packQty;
      }
      await this.allocationRepo.save(allocation);
      needByItem.set(allocation.outboundItemId, need - packQty);
    }
  }

  private resolveAllocationStatus(
    items: Array<{
      requestedQuantity: number;
      allocatedQuantity: number;
      backorderQuantity?: number;
    }>,
  ): NSOutbound.EOutboundStatus {
    const hasBackorder = items.some(
      (item) => (item.backorderQuantity ?? 0) > 0,
    );
    if (hasBackorder) return NSOutbound.EOutboundStatus.BACKORDER;

    const open = items.some(
      (item) => item.allocatedQuantity < item.requestedQuantity,
    );
    return open
      ? NSOutbound.EOutboundStatus.PARTIALLY_ALLOCATED
      : NSOutbound.EOutboundStatus.ALLOCATED;
  }

  private async reloadItems(outboundId: string) {
    return this.outboundItemRepo.find({
      where: {
        tenantId: clientSessionContext.tenantId,
        outboundId,
      },
    });
  }

  /**
   * Soft-reserve only the short-picked gap (no nested full allocate).
   * Returns qty newly allocated.
   */
  private async softReserveShortfall(
    outbound: OutboundEntity,
    shortfallByItem: Map<string, number>,
  ): Promise<number> {
    if (shortfallByItem.size === 0) return 0;

    const tenantId = clientSessionContext.tenantId;
    let totalAllocated = 0;
    const items = await this.reloadItems(outbound.id!);

    for (const item of items) {
      let remaining = shortfallByItem.get(item.id!) ?? 0;
      if (remaining <= 0) continue;

      const candidates = await this.findAllocatableBalances(
        outbound.warehouseId,
        item.productId,
        NSOutbound.EAllocationLogic.FIFO,
      );

      for (const balance of candidates) {
        if (remaining <= 0) break;
        const locked = await this.inventoryRepo.findOne({
          where: { id: balance.id, tenantId },
          lock: { mode: "pessimistic_write" },
        });
        if (!locked) continue;

        const reserved = await this.reservedQty(locked.id!);
        const available = locked.quantity - reserved;
        if (available <= 0) continue;

        const take = Math.min(available, remaining);
        await this.allocationRepo.save(
          this.allocationRepo.create({
            tenantId,
            outboundId: outbound.id,
            outboundItemId: item.id,
            inventoryId: locked.id,
            locationId: locked.locationId,
            lpnId: locked.lpnId ?? null,
            quantity: take,
            status: NSOutbound.EAllocationStatus.ALLOCATED,
          }),
        );

        remaining -= take;
        item.allocatedQuantity += take;
        totalAllocated += take;
      }

      await this.outboundItemRepo.save(item);
    }

    if (totalAllocated > 0) {
      outbound.status = this.resolveAllocationStatus(await this.reloadItems(outbound.id!));
      await this.outboundRepo.save(outbound);
    }

    return totalAllocated;
  }

  /** Record remaining requested − allocated − backorder gap as backorder. */
  private async markUnfilledAsBackorder(outboundId: string) {
    const items = await this.reloadItems(outboundId);
    for (const item of items) {
      const open =
        item.requestedQuantity -
        item.allocatedQuantity -
        (item.backorderQuantity ?? 0);
      if (open > 0) {
        item.backorderQuantity = (item.backorderQuantity ?? 0) + open;
        await this.outboundItemRepo.save(item);
      }
    }
  }

  private async findAllocatableBalances(
    warehouseId: string,
    productId: string,
    strategy: NSOutbound.EAllocationLogic,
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
    const balances = await this.inventoryRepo.find({
      where: {
        tenantId,
        warehouseId,
        productId,
        inventoryStatus: NSInventory.EStatus.GOOD,
        locationId: In(locationIds),
        quantity: MoreThan(0),
        containerId: IsNull(),
      } as any,
    });

    return this.sortBalances(balances, strategy);
  }

  private sortBalances(
    balances: InventoryEntity[],
    strategy: NSOutbound.EAllocationLogic,
  ): InventoryEntity[] {
    const created = (row: InventoryEntity) =>
      new Date(row.createdDate as Date).getTime();

    if (strategy === NSOutbound.EAllocationLogic.FEFO) {
      return [...balances].sort((a, b) => {
        const ae = a.expiryDate;
        const be = b.expiryDate;
        if (!ae && !be) return created(a) - created(b);
        if (!ae) return 1;
        if (!be) return -1;
        if (ae !== be) return ae < be ? -1 : 1;
        return created(a) - created(b);
      });
    }

    // FIFO: oldest receipt first; expiry as tie-break
    return [...balances].sort((a, b) => {
      const c = created(a) - created(b);
      if (c !== 0) return c;
      const ae = a.expiryDate ?? "9999-12-31";
      const be = b.expiryDate ?? "9999-12-31";
      return ae < be ? -1 : ae > be ? 1 : 0;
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
