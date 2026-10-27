import { Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { In } from "typeorm";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import {
  maxReceivableQuantity,
  INBOUND_OVER_RECEIVE_TOLERANCE_PERCENT,
} from "~/common/constants/inbound-receive.policy";
import {
  NSInbound,
  NSInventory,
  NSLocation,
  NSLpn,
  NSNumbering,
} from "~/common/enums";
import {
  InboundItemRepo,
  InboundRepo,
  LocationRepo,
  LpnRepo,
  ProductRepo,
  PutawayTaskRepo,
  SupplierRepo,
  UomRepo,
  WarehouseRepo,
  InventoryRepo,
} from "~/domains/primary";
import { InboundEntity } from "~/domains/primary/inbound/inbound.entity";
import { OutboxService } from "~/modules/outbox/outbox.service";
import { clientSessionContext } from "../client-session.context";
import {
  applyWarehouseScopeToWhere,
  assertWarehouseAccess,
} from "../@utils/warehouse-scope.util";
import { InventoryService } from "../inventory/inventory.service";
import { NumberingConfigService } from "../numbering-config/numbering-config.service";
import {
  ConfirmPutawayDto,
  CreateInboundDto,
  ListInboundDto,
  QcInboundDto,
  ReceiveInboundLineDto,
  UpdateInboundDto,
} from "./dto";

@Injectable()
export class InboundService {
  constructor(
    @InjectRepo(InboundRepo) private readonly inboundRepo: InboundRepo,
    @InjectRepo(InboundItemRepo)
    private readonly inboundItemRepo: InboundItemRepo,
    @InjectRepo(PutawayTaskRepo)
    private readonly putawayTaskRepo: PutawayTaskRepo,
    @InjectRepo(WarehouseRepo) private readonly warehouseRepo: WarehouseRepo,
    @InjectRepo(SupplierRepo) private readonly supplierRepo: SupplierRepo,
    @InjectRepo(ProductRepo) private readonly productRepo: ProductRepo,
    @InjectRepo(UomRepo) private readonly uomRepo: UomRepo,
    @InjectRepo(LocationRepo) private readonly locationRepo: LocationRepo,
    @InjectRepo(LpnRepo) private readonly lpnRepo: LpnRepo,
    @InjectRepo(InventoryRepo) private readonly inventoryRepo: InventoryRepo,
    private readonly inventoryService: InventoryService,
    private readonly numberingConfigService: NumberingConfigService,
    private readonly eventEmitter: EventEmitter2,
    private readonly outboxService: OutboxService,
  ) {}

  async list(params: ListInboundDto) {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };
    if (params.warehouseId) where.warehouseId = params.warehouseId;
    if (params.status) where.status = params.status;
    applyWarehouseScopeToWhere(where);

    return this.inboundRepo.findPagination(
      {
        where,
        relations: { warehouse: true, supplier: true },
        order: { createdDate: "DESC" },
      },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );
  }

  async detail(id: string) {
    const inbound = await this.findInboundOrFail(id, {
      items: { product: true, uom: true },
      supplier: true,
      warehouse: true,
    });
    const putawayTasks = await this.putawayTaskRepo.find({
      where: {
        inboundId: id,
        tenantId: clientSessionContext.tenantId,
      },
      relations: {
        lpn: true,
        fromLocation: true,
        toLocation: true,
        inboundItem: { product: true },
      },
      order: { createdDate: "ASC" },
    });
    return { ...inbound, putawayTasks };
  }

  @Transactional()
  async create(dto: CreateInboundDto) {
    const tenantId = clientSessionContext.tenantId;
    assertWarehouseAccess(dto.warehouseId);

    const warehouse = await this.warehouseRepo.findOne({
      where: { id: dto.warehouseId, tenantId },
    });
    if (!warehouse) throw new BusinessException("Warehouse not found");

    if (dto.supplierId) {
      const supplier = await this.supplierRepo.findOne({
        where: { id: dto.supplierId, tenantId },
      });
      if (!supplier) throw new BusinessException("Supplier not found");
    }

    const referenceNumber =
      dto.referenceNumber?.trim() ||
      (await this.numberingConfigService.nextReference(
        NSNumbering.EEntityType.INBOUND,
        dto.warehouseId,
      ));

    const existing = await this.inboundRepo.findOne({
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

    const inbound = await this.inboundRepo.save(
      this.inboundRepo.create({
        tenantId,
        referenceNumber,
        warehouseId: dto.warehouseId,
        supplierId: dto.supplierId ?? null,
        plannedArrivalDate: dto.plannedArrivalDate ?? null,
        note: dto.note ?? null,
        status: NSInbound.EInboundStatus.PLANNED,
      }),
    );

    const items = await Promise.all(
      dto.items.map((item) =>
        this.inboundItemRepo.save(
          this.inboundItemRepo.create({
            tenantId,
            inboundId: inbound.id,
            productId: item.productId,
            uomId: item.uomId,
            plannedQuantity: item.plannedQuantity,
            receivedQuantity: 0,
            batchNumber: item.batchNumber ?? null,
            expiryDate: item.expiryDate ?? null,
          }),
        ),
      ),
    );

    return { ...inbound, items };
  }

  @Transactional()
  async update(id: string, dto: UpdateInboundDto) {
    const tenantId = clientSessionContext.tenantId;
    const inbound = await this.findInboundOrFail(id, { items: true });
    if (inbound.status !== NSInbound.EInboundStatus.PLANNED) {
      throw new BusinessException(
        "Only PLANNED inbound can be updated",
      );
    }

    const warehouseId = dto.warehouseId ?? inbound.warehouseId;
    assertWarehouseAccess(warehouseId);

    if (dto.warehouseId && dto.warehouseId !== inbound.warehouseId) {
      const warehouse = await this.warehouseRepo.findOne({
        where: { id: dto.warehouseId, tenantId },
      });
      if (!warehouse) throw new BusinessException("Warehouse not found");
    }

    if (dto.supplierId) {
      const supplier = await this.supplierRepo.findOne({
        where: { id: dto.supplierId, tenantId },
      });
      if (!supplier) throw new BusinessException("Supplier not found");
    }

    const referenceNumber =
      dto.referenceNumber?.trim() ?? inbound.referenceNumber;
    if (referenceNumber !== inbound.referenceNumber) {
      const existing = await this.inboundRepo.findOne({
        where: {
          tenantId,
          warehouseId,
          referenceNumber,
        },
      });
      if (existing && existing.id !== id) {
        throw new BusinessException(
          "Reference number already exists in this warehouse",
        );
      }
    }

    inbound.referenceNumber = referenceNumber;
    if (dto.warehouseId !== undefined) inbound.warehouseId = dto.warehouseId;
    if (dto.supplierId !== undefined) {
      inbound.supplierId = dto.supplierId ?? null;
    }
    if (dto.plannedArrivalDate !== undefined) {
      inbound.plannedArrivalDate = dto.plannedArrivalDate ?? null;
    }
    if (dto.note !== undefined) inbound.note = dto.note ?? null;
    await this.inboundRepo.save(inbound);

    for (const item of dto.items) {
      if (item.isDeleted) {
        if (!item.id) continue;
        const existing = inbound.items?.find((row) => row.id === item.id);
        if (!existing) throw new BusinessException("Inbound item not found");
        if (existing.receivedQuantity > 0) {
          throw new BusinessException(
            "Cannot delete line that has been received",
          );
        }
        await this.inboundItemRepo.delete({ id: item.id, tenantId });
        continue;
      }

      if (
        !item.productId ||
        !item.uomId ||
        item.plannedQuantity === undefined
      ) {
        throw new BusinessException("Inbound item fields are required");
      }

      const product = await this.productRepo.findOne({
        where: { id: item.productId, tenantId },
      });
      if (!product) throw new BusinessException("Product not found");
      const uom = await this.uomRepo.findOne({
        where: { id: item.uomId, tenantId },
      });
      if (!uom) throw new BusinessException("UOM not found");

      if (item.id) {
        const existing = inbound.items?.find((row) => row.id === item.id);
        if (!existing) throw new BusinessException("Inbound item not found");
        if (existing.receivedQuantity > 0) {
          throw new BusinessException(
            "Cannot update line that has been received",
          );
        }
        existing.productId = item.productId;
        existing.uomId = item.uomId;
        existing.plannedQuantity = item.plannedQuantity;
        existing.batchNumber = item.batchNumber ?? null;
        existing.expiryDate = item.expiryDate ?? null;
        await this.inboundItemRepo.save(existing);
      } else {
        await this.inboundItemRepo.save(
          this.inboundItemRepo.create({
            tenantId,
            inboundId: inbound.id,
            productId: item.productId,
            uomId: item.uomId,
            plannedQuantity: item.plannedQuantity,
            receivedQuantity: 0,
            batchNumber: item.batchNumber ?? null,
            expiryDate: item.expiryDate ?? null,
          }),
        );
      }
    }

    return this.detail(id);
  }

  @Transactional()
  async startReceiving(id: string) {
    const inbound = await this.findInboundOrFail(id);
    this.assertTransition(
      inbound.status,
      NSInbound.EInboundStatus.PLANNED,
      "startReceiving",
    );
    inbound.status = NSInbound.EInboundStatus.RECEIVING;
    await this.inboundRepo.save(inbound);
    return this.detail(id);
  }

  @Transactional()
  async receiveLine(id: string, dto: ReceiveInboundLineDto) {
    const inbound = await this.findInboundOrFail(id, { items: true });
    if (inbound.status !== NSInbound.EInboundStatus.RECEIVING) {
      throw new BusinessException(`Cannot receive in status ${inbound.status}`);
    }

    const item = inbound.items?.find((row) => row.id === dto.inboundItemId);
    if (!item) throw new BusinessException("Inbound item not found");

    const newReceivedTotal = item.receivedQuantity + dto.quantity;
    const maxAllowed = maxReceivableQuantity(item.plannedQuantity);
    if (newReceivedTotal > maxAllowed) {
      throw new BusinessException(
        `Receive quantity exceeds planned + ${INBOUND_OVER_RECEIVE_TOLERANCE_PERCENT}% tolerance (max ${maxAllowed})`,
      );
    }
    if (newReceivedTotal > item.plannedQuantity) {
      const note = dto.discrepancyNote?.trim();
      if (!note) {
        throw new BusinessException(
          "discrepancyNote is required when receiving over planned quantity",
        );
      }
      item.discrepancyNote = item.discrepancyNote
        ? `${item.discrepancyNote}\n${note}`
        : note;
    }

    const staging = await this.resolveStagingLocation(
      inbound.warehouseId,
      dto.stagingLocationId,
    );

    const lpn = await this.ensureLpn({
      warehouseId: inbound.warehouseId,
      locationId: staging.id,
      lpnNumber: dto.lpnNumber,
      referenceNumber: inbound.referenceNumber,
    });

    const batchNumber = dto.batchNumber ?? item.batchNumber ?? null;
    const expiryDate = dto.expiryDate ?? item.expiryDate ?? null;

    await this.inventoryService.adjust({
      productId: item.productId,
      locationId: staging.id,
      lpnId: lpn.id,
      inventoryStatus: NSInventory.EStatus.GOOD,
      batchNumber: batchNumber ?? undefined,
      expiryDate: expiryDate ?? undefined,
      delta: dto.quantity,
      notes: `INBOUND_RECEIVE:${inbound.id}`,
    });

    item.receivedQuantity = newReceivedTotal;
    await this.inboundItemRepo.save(item);

    await this.putawayTaskRepo.save(
      this.putawayTaskRepo.create({
        tenantId: clientSessionContext.tenantId,
        inboundId: inbound.id,
        inboundItemId: item.id,
        lpnId: lpn.id,
        fromLocationId: staging.id,
        quantity: dto.quantity,
        status: NSInbound.EPutawayTaskStatus.PENDING,
        qcStatus: NSInbound.EQcStatus.PENDING,
      }),
    );

    const refreshedItems = await this.inboundItemRepo.find({
      where: { inboundId: inbound.id, tenantId: clientSessionContext.tenantId },
    });
    const allReceived = refreshedItems.every(
      (row) => row.receivedQuantity >= row.plannedQuantity,
    );

    if (allReceived) {
      inbound.status = NSInbound.EInboundStatus.RECEIVED;
      inbound.receivedDate = new Date();
      await this.inboundRepo.save(inbound);
      await this.outboxService.enqueue({
        eventName: "inbound.received",
        idempotencyKey: `inbound.received:${inbound.id}`,
        tenantId: inbound.tenantId,
        payload: {
          inboundId: inbound.id,
          warehouseId: inbound.warehouseId,
          tenantId: inbound.tenantId,
        },
      });
    }

    return this.detail(id);
  }

  @Transactional()
  async qc(id: string, dto: QcInboundDto) {
    const inbound = await this.findInboundOrFail(id);
    if (
      inbound.status !== NSInbound.EInboundStatus.RECEIVING &&
      inbound.status !== NSInbound.EInboundStatus.RECEIVED &&
      inbound.status !== NSInbound.EInboundStatus.PUTAWAY
    ) {
      throw new BusinessException(`Cannot QC in status ${inbound.status}`);
    }

    const task = await this.putawayTaskRepo.findOne({
      where: {
        tenantId: clientSessionContext.tenantId,
        inboundId: inbound.id,
        lpnId: dto.lpnId,
        status: NSInbound.EPutawayTaskStatus.PENDING,
      },
    });
    if (!task) throw new BusinessException("Pending putaway task not found");
    if (task.qcStatus !== NSInbound.EQcStatus.PENDING) {
      throw new BusinessException(`QC already decided: ${task.qcStatus}`);
    }

    const inboundItem = await this.inboundItemRepo.findOne({
      where: {
        id: task.inboundItemId,
        tenantId: clientSessionContext.tenantId,
      },
    });
    if (!inboundItem) throw new BusinessException("Inbound item not found");

    const balance = await this.inventoryRepo.findOne({
      where: {
        tenantId: clientSessionContext.tenantId,
        warehouseId: inbound.warehouseId,
        productId: inboundItem.productId,
        lpnId: dto.lpnId,
        locationId: task.fromLocationId,
        inventoryStatus: NSInventory.EStatus.GOOD,
      } as any,
    });
    if (!balance) {
      throw new BusinessException("Staging inventory not found for LPN");
    }

    const qcLines = this.resolveQcLines(dto, task.quantity);
    const lineTotal = qcLines.reduce((sum, line) => sum + line.quantity, 0);
    if (lineTotal !== task.quantity) {
      throw new BusinessException(
        `QC line quantities must sum to ${task.quantity}`,
      );
    }

    task.qcNote = dto.note ?? null;
    let passQty = 0;
    let goodInventoryId = balance.id!;

    for (const line of qcLines) {
      if (line.result === NSInbound.EQcResult.PASS) {
        passQty += line.quantity;
        continue;
      }

      const targetStatus =
        line.result === NSInbound.EQcResult.FAIL
          ? NSInventory.EStatus.QA_HOLD
          : NSInventory.EStatus.DAMAGED;

      await this.inventoryService.hold({
        inventoryId: goodInventoryId,
        targetStatus,
        quantity: line.quantity,
        reason:
          line.note ??
          dto.note ??
          `INBOUND_QC_${line.result}:${inbound.id}`,
      });

      const refreshed = await this.inventoryRepo.findOne({
        where: {
          tenantId: clientSessionContext.tenantId,
          warehouseId: inbound.warehouseId,
          productId: inboundItem.productId,
          lpnId: dto.lpnId,
          locationId: task.fromLocationId,
          inventoryStatus: NSInventory.EStatus.GOOD,
        } as any,
      });
      if (!refreshed && passQty === 0) {
        goodInventoryId = "";
        break;
      }
      if (refreshed) {
        goodInventoryId = refreshed.id!;
      }
    }

    if (passQty > 0) {
      task.quantity = passQty;
      task.qcStatus = NSInbound.EQcStatus.PASSED;
      task.status = NSInbound.EPutawayTaskStatus.PENDING;
      await this.putawayTaskRepo.save(task);

      for (const line of qcLines) {
        if (line.result === NSInbound.EQcResult.PASS) continue;
        const nonPassTask = this.putawayTaskRepo.create({
          tenantId: clientSessionContext.tenantId,
          inboundId: inbound.id,
          inboundItemId: inboundItem.id,
          lpnId: dto.lpnId,
          fromLocationId: task.fromLocationId,
          quantity: line.quantity,
          status: NSInbound.EPutawayTaskStatus.CANCELLED,
          qcStatus:
            line.result === NSInbound.EQcResult.DAMAGE
              ? NSInbound.EQcStatus.DAMAGED
              : NSInbound.EQcStatus.FAILED,
          qcNote: line.note ?? dto.note ?? null,
        });
        await this.putawayTaskRepo.save(nonPassTask);
      }
    } else {
      const allDamaged = qcLines.every(
        (line) => line.result === NSInbound.EQcResult.DAMAGE,
      );
      task.qcStatus = allDamaged
        ? NSInbound.EQcStatus.DAMAGED
        : NSInbound.EQcStatus.FAILED;
      task.status = NSInbound.EPutawayTaskStatus.CANCELLED;
      task.qcNote =
        dto.note ??
        (qcLines
          .map((l) => l.note)
          .filter(Boolean)
          .join("; ") || null);
      await this.putawayTaskRepo.save(task);
    }

    const qcSummary = qcLines
      .map((line) => `${line.result}:${line.quantity}`)
      .join(",");

    await this.outboxService.enqueue({
      eventName: "inbound.checked",
      idempotencyKey: `inbound.checked:${inbound.id}:${dto.lpnId}:${qcSummary}`,
      tenantId: inbound.tenantId,
      payload: {
        inboundId: inbound.id,
        lpnId: dto.lpnId,
        lines: qcLines,
        warehouseId: inbound.warehouseId,
        tenantId: inbound.tenantId,
      },
    });

    return this.detail(id);
  }

  private resolveQcLines(
    dto: QcInboundDto,
    taskQuantity: number,
  ): Array<{ result: NSInbound.EQcResult; quantity: number; note?: string }> {
    if (dto.lines?.length) {
      return dto.lines;
    }
    if (!dto.result) {
      throw new BusinessException("QC result or lines are required");
    }
    return [{ result: dto.result, quantity: taskQuantity, note: dto.note }];
  }

  async suggestPutaway(id: string, lpnId: string) {
    const inbound = await this.findInboundOrFail(id);
    const task = await this.putawayTaskRepo.findOne({
      where: {
        tenantId: clientSessionContext.tenantId,
        inboundId: inbound.id,
        lpnId,
        status: NSInbound.EPutawayTaskStatus.PENDING,
      },
    });
    if (!task) throw new BusinessException("Pending putaway task not found");

    const inboundItem = await this.inboundItemRepo.findOne({
      where: {
        id: task.inboundItemId,
        tenantId: clientSessionContext.tenantId,
      },
    });
    if (!inboundItem) throw new BusinessException("Inbound item not found");

    const locations = await this.locationRepo.find({
      where: {
        tenantId: clientSessionContext.tenantId,
        warehouseId: inbound.warehouseId,
        locationType: NSLocation.ELocationType.STORAGE,
        status: NSLocation.EStatus.ACTIVE,
      },
      order: { code: "ASC" },
    });
    if (!locations.length) {
      return {
        lpnId,
        productId: inboundItem.productId,
        qcStatus: task.qcStatus,
        suggestions: [],
      };
    }

    const locationIds = locations.map((loc) => loc.id);
    const balances = await this.inventoryRepo.find({
      where: {
        tenantId: clientSessionContext.tenantId,
        warehouseId: inbound.warehouseId,
        locationId: In(locationIds),
      } as any,
    });

    const occupancy = new Map<string, number>();
    const sameProduct = new Set<string>();
    for (const bal of balances) {
      occupancy.set(
        bal.locationId,
        (occupancy.get(bal.locationId) ?? 0) + bal.quantity,
      );
      if (
        bal.productId === inboundItem.productId &&
        bal.inventoryStatus === NSInventory.EStatus.GOOD
      ) {
        sameProduct.add(bal.locationId);
      }
    }

    const ranked = locations
      .filter((loc) => {
        if (loc.maxPallets == null) return true;
        return loc.currentPallets < loc.maxPallets;
      })
      .map((loc) => {
        const qty = occupancy.get(loc.id) ?? 0;
        const affinity = sameProduct.has(loc.id);
        return {
          locationId: loc.id,
          code: loc.code,
          name: loc.name,
          occupiedQuantity: qty,
          sameProduct: affinity,
          reason: affinity
            ? "Same product already stored"
            : qty === 0
              ? "Empty STORAGE bin"
              : "Lightest STORAGE occupancy",
          score: (affinity ? 0 : 1000) + qty,
        };
      })
      .sort((a, b) => a.score - b.score || a.code.localeCompare(b.code))
      .slice(0, 5)
      .map(({ score: _score, ...rest }) => rest);

    return {
      lpnId,
      productId: inboundItem.productId,
      qcStatus: task.qcStatus,
      suggestions: ranked,
    };
  }

  @Transactional()
  async confirmPutaway(id: string, dto: ConfirmPutawayDto) {
    const inbound = await this.findInboundOrFail(id);
    if (
      inbound.status !== NSInbound.EInboundStatus.RECEIVED &&
      inbound.status !== NSInbound.EInboundStatus.PUTAWAY
    ) {
      throw new BusinessException(`Cannot putaway in status ${inbound.status}`);
    }

    const task = await this.putawayTaskRepo.findOne({
      where: {
        tenantId: clientSessionContext.tenantId,
        inboundId: inbound.id,
        lpnId: dto.lpnId,
        status: NSInbound.EPutawayTaskStatus.PENDING,
      },
    });
    if (!task) throw new BusinessException("Pending putaway task not found");
    if (task.qcStatus !== NSInbound.EQcStatus.PASSED) {
      throw new BusinessException(
        `QC must PASS before putaway (current: ${task.qcStatus})`,
      );
    }

    const toLocation = await this.locationRepo.findOne({
      where: {
        id: dto.toLocationId,
        tenantId: clientSessionContext.tenantId,
      },
    });
    if (!toLocation) throw new BusinessException("Target location not found");
    assertWarehouseAccess(toLocation.warehouseId);
    if (toLocation.warehouseId !== inbound.warehouseId) {
      throw new BusinessException("Target location warehouse mismatch");
    }
    if (toLocation.locationType !== NSLocation.ELocationType.STORAGE) {
      throw new BusinessException("Putaway target must be a STORAGE location");
    }
    if (
      toLocation.maxPallets != null &&
      toLocation.currentPallets >= toLocation.maxPallets
    ) {
      throw new BusinessException(
        `Location ${toLocation.code} is at pallet capacity (${toLocation.maxPallets})`,
      );
    }

    const inboundItem = await this.inboundItemRepo.findOne({
      where: {
        id: task.inboundItemId,
        tenantId: clientSessionContext.tenantId,
      },
    });
    if (!inboundItem) throw new BusinessException("Inbound item not found");

    const balance = await this.inventoryRepo.findOne({
      where: {
        tenantId: clientSessionContext.tenantId,
        warehouseId: inbound.warehouseId,
        productId: inboundItem.productId,
        lpnId: dto.lpnId,
        locationId: task.fromLocationId,
        inventoryStatus: NSInventory.EStatus.GOOD,
      } as any,
    });
    if (!balance || balance.quantity < task.quantity) {
      throw new BusinessException("Staging inventory not found for LPN");
    }

    await this.inventoryService.move({
      inventoryId: balance.id!,
      toLocationId: toLocation.id!,
      quantity: task.quantity,
      notes: `INBOUND_PUTAWAY:${inbound.id}`,
    });

    if (toLocation.maxPallets != null) {
      toLocation.currentPallets += 1;
      await this.locationRepo.save(toLocation);
    }

    const lpn = await this.lpnRepo.findOne({
      where: { id: dto.lpnId, tenantId: clientSessionContext.tenantId },
    });
    if (!lpn) throw new BusinessException("LPN not found");
    lpn.locationId = toLocation.id;
    lpn.status = NSLpn.EStatus.STORED;
    await this.lpnRepo.save(lpn);

    task.toLocationId = toLocation.id;
    task.status = NSInbound.EPutawayTaskStatus.COMPLETED;
    await this.putawayTaskRepo.save(task);

    if (inbound.status === NSInbound.EInboundStatus.RECEIVED) {
      inbound.status = NSInbound.EInboundStatus.PUTAWAY;
      await this.inboundRepo.save(inbound);
    }

    this.eventEmitter.emit("lpn.stored", {
      lpnId: lpn.id,
      inboundId: inbound.id,
    });

    const pending = await this.putawayTaskRepo.count({
      where: {
        tenantId: clientSessionContext.tenantId,
        inboundId: inbound.id,
        status: NSInbound.EPutawayTaskStatus.PENDING,
      },
    });
    if (pending === 0) {
      inbound.status = NSInbound.EInboundStatus.COMPLETED;
      await this.inboundRepo.save(inbound);
    }

    return this.detail(id);
  }

  @Transactional()
  async complete(id: string) {
    const inbound = await this.findInboundOrFail(id);
    if (inbound.status === NSInbound.EInboundStatus.COMPLETED) {
      return inbound;
    }
    if (inbound.status !== NSInbound.EInboundStatus.PUTAWAY) {
      throw new BusinessException(
        `Cannot complete inbound in status ${inbound.status}`,
      );
    }

    const pending = await this.putawayTaskRepo.count({
      where: {
        tenantId: clientSessionContext.tenantId,
        inboundId: inbound.id,
        status: NSInbound.EPutawayTaskStatus.PENDING,
      },
    });
    if (pending > 0) {
      throw new BusinessException("Putaway tasks still pending");
    }

    inbound.status = NSInbound.EInboundStatus.COMPLETED;
    return this.inboundRepo.save(inbound);
  }

  @Transactional()
  async cancel(id: string) {
    const inbound = await this.findInboundOrFail(id, { items: true });
    if (
      inbound.status !== NSInbound.EInboundStatus.PLANNED &&
      inbound.status !== NSInbound.EInboundStatus.RECEIVING
    ) {
      throw new BusinessException(
        `Cannot cancel inbound in status ${inbound.status}`,
      );
    }

    const hasReceived = (inbound.items ?? []).some(
      (item) => item.receivedQuantity > 0,
    );
    if (hasReceived) {
      throw new BusinessException(
        "Cannot cancel after stock has been received",
      );
    }

    inbound.status = NSInbound.EInboundStatus.CANCELLED;
    await this.inboundRepo.save(inbound);
    return this.detail(id);
  }

  private assertTransition(
    current: NSInbound.EInboundStatus,
    expected: NSInbound.EInboundStatus,
    action: string,
  ) {
    if (current !== expected) {
      throw new BusinessException(
        `Invalid transition for ${action}: expected ${expected}, got ${current}`,
      );
    }
  }

  private async findInboundOrFail(
    id: string,
    relations?: Record<string, unknown>,
  ): Promise<InboundEntity> {
    const tenantId = clientSessionContext.tenantId;
    const inbound = await this.inboundRepo.findOne({
      where: { id, tenantId },
      relations,
    });
    if (!inbound) throw new BusinessException("Inbound not found");
    assertWarehouseAccess(inbound.warehouseId);
    return inbound;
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

  private async ensureLpn(params: {
    warehouseId: string;
    locationId: string;
    lpnNumber?: string;
    referenceNumber: string;
  }) {
    const tenantId = clientSessionContext.tenantId;
    const lpnNumber =
      params.lpnNumber ??
      `LPN-${params.referenceNumber}-${Date.now().toString(36).toUpperCase()}`;

    const existing = await this.lpnRepo.findOne({
      where: { tenantId, warehouseId: params.warehouseId, lpnNumber },
    });
    if (existing) {
      if (existing.locationId && existing.locationId !== params.locationId) {
        throw new BusinessException(
          "LPN already exists at a different location",
        );
      }
      existing.locationId = params.locationId;
      existing.status = NSLpn.EStatus.AVAILABLE;
      return this.lpnRepo.save(existing);
    }

    return this.lpnRepo.save(
      this.lpnRepo.create({
        tenantId,
        lpnNumber,
        warehouseId: params.warehouseId,
        locationId: params.locationId,
        status: NSLpn.EStatus.AVAILABLE,
      }),
    );
  }
}
