import { Injectable } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { IsNull } from "typeorm";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import { NSInventory } from "~/common/enums";
import {
  InventoryRepo,
  InventoryTransactionRepo,
  LocationRepo,
  LpnRepo,
  ProductRepo,
} from "~/domains/primary";
import { InventoryEntity } from "~/domains/primary/inventory/inventory.entity";
import { clientSessionContext } from "../client-session.context";
import {
  applyWarehouseScopeToWhere,
  assertWarehouseAccess,
} from "../@utils/warehouse-scope.util";
import {
  AdjustInventoryDto,
  HoldInventoryDto,
  ListInventoryDto,
  MoveInventoryDto,
  ReleaseInventoryDto,
} from "./dto";

type BalanceGrain = {
  productId: string;
  locationId: string;
  warehouseId: string;
  lpnId?: string | null;
  containerId?: string | null;
  inventoryStatus: NSInventory.EStatus;
  batchNumber?: string | null;
  expiryDate?: string | null;
};

@Injectable()
export class InventoryService {
  constructor(
    @InjectRepo(InventoryRepo) private readonly inventoryRepo: InventoryRepo,
    @InjectRepo(InventoryTransactionRepo)
    private readonly txnRepo: InventoryTransactionRepo,
    @InjectRepo(ProductRepo) private readonly productRepo: ProductRepo,
    @InjectRepo(LocationRepo) private readonly locationRepo: LocationRepo,
    @InjectRepo(LpnRepo) private readonly lpnRepo: LpnRepo,
  ) {}

  async list(params: ListInventoryDto) {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };
    if (params.warehouseId) where.warehouseId = params.warehouseId;
    if (params.productId) where.productId = params.productId;
    if (params.locationId) where.locationId = params.locationId;
    if (params.inventoryStatus) where.inventoryStatus = params.inventoryStatus;
    applyWarehouseScopeToWhere(where);

    return this.inventoryRepo.findPagination(
      { where, order: { createdDate: "DESC" } },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );
  }

  async detail(id: string) {
    const tenantId = clientSessionContext.tenantId;
    const row = await this.inventoryRepo.findOne({
      where: { id, tenantId },
      relations: { product: true, location: true, lpn: true },
    });
    if (!row) throw new BusinessException("Inventory not found");
    assertWarehouseAccess(row.warehouseId);
    return row;
  }

  /** Single facade entry for qty changes — always writes ADJUSTMENT ledger. */
  @Transactional()
  async adjust(dto: AdjustInventoryDto) {
    if (!Number.isInteger(dto.delta) || dto.delta === 0) {
      throw new BusinessException("Delta must be a non-zero integer");
    }

    let inventory: InventoryEntity;

    if (dto.inventoryId) {
      inventory = await this.detail(dto.inventoryId);
    } else {
      if (!dto.productId || !dto.locationId) {
        throw new BusinessException(
          "productId and locationId are required when inventoryId is omitted",
        );
      }
      if (dto.delta < 0) {
        throw new BusinessException(
          "Cannot create inventory with negative quantity",
        );
      }

      const location = await this.assertLocation(dto.locationId);
      await this.assertProduct(dto.productId);
      await this.assertLpnOptional(dto.lpnId, location.warehouseId);

      const grain: BalanceGrain = {
        productId: dto.productId,
        locationId: location.id,
        warehouseId: location.warehouseId,
        lpnId: dto.lpnId ?? null,
        containerId: null,
        inventoryStatus: dto.inventoryStatus ?? NSInventory.EStatus.GOOD,
        batchNumber: dto.batchNumber ?? null,
        expiryDate: dto.expiryDate ?? null,
      };

      inventory =
        (await this.findBalance(grain)) ??
        (await this.createBalance(grain, 0));
    }

    const nextQty = inventory.quantity + dto.delta;
    if (nextQty < 0) {
      throw new BusinessException("Inventory quantity cannot be negative");
    }

    inventory.quantity = nextQty;
    const saved = await this.inventoryRepo.save(inventory);

    await this.writeLedger({
      warehouseId: saved.warehouseId,
      productId: saved.productId,
      inventoryId: saved.id,
      lpnId: saved.lpnId,
      transactionType: NSInventory.ETransactionType.ADJUSTMENT,
      quantity: dto.delta,
      fromLocationId: dto.delta < 0 ? saved.locationId : null,
      toLocationId: dto.delta > 0 ? saved.locationId : null,
      notes: dto.notes,
    });

    return saved;
  }

  @Transactional()
  async move(dto: MoveInventoryDto) {
    const source = await this.detail(dto.inventoryId);
    if (source.inventoryStatus !== NSInventory.EStatus.GOOD) {
      throw new BusinessException("Only GOOD inventory can be moved");
    }
    if (dto.quantity > source.quantity) {
      throw new BusinessException("Move quantity exceeds available stock");
    }

    const toLocation = await this.assertLocation(dto.toLocationId);
    if (toLocation.warehouseId !== source.warehouseId) {
      throw new BusinessException("Cannot move inventory across warehouses");
    }
    if (toLocation.id === source.locationId) {
      throw new BusinessException("Source and target location must differ");
    }

    source.quantity -= dto.quantity;
    await this.inventoryRepo.save(source);

    const grain: BalanceGrain = {
      productId: source.productId,
      locationId: toLocation.id,
      warehouseId: source.warehouseId,
      lpnId: source.lpnId ?? null,
      containerId: source.containerId ?? null,
      inventoryStatus: source.inventoryStatus,
      batchNumber: source.batchNumber ?? null,
      expiryDate: source.expiryDate ?? null,
    };

    let target = await this.findBalance(grain);
    if (!target) {
      target = await this.createBalance(grain, dto.quantity);
    } else {
      target.quantity += dto.quantity;
      target = await this.inventoryRepo.save(target);
    }

    await this.writeLedger({
      warehouseId: source.warehouseId,
      productId: source.productId,
      inventoryId: source.id,
      lpnId: source.lpnId,
      transactionType: NSInventory.ETransactionType.MOVEMENT,
      quantity: -dto.quantity,
      fromLocationId: source.locationId,
      toLocationId: toLocation.id,
      notes: dto.notes,
    });

    await this.writeLedger({
      warehouseId: source.warehouseId,
      productId: source.productId,
      inventoryId: target.id,
      lpnId: target.lpnId,
      transactionType: NSInventory.ETransactionType.MOVEMENT,
      quantity: dto.quantity,
      fromLocationId: source.locationId,
      toLocationId: toLocation.id,
      notes: dto.notes,
    });

    return { source, target };
  }

  /**
   * Stamp staging stock onto a ship container (same location, new grain).
   * Used by outbound pack — does not change location.
   */
  @Transactional()
  async assignToContainer(dto: {
    inventoryId: string;
    containerId: string;
    quantity: number;
    notes?: string;
  }) {
    if (!Number.isInteger(dto.quantity) || dto.quantity < 1) {
      throw new BusinessException("Quantity must be a positive integer");
    }

    const source = await this.detail(dto.inventoryId);
    if (source.inventoryStatus !== NSInventory.EStatus.GOOD) {
      throw new BusinessException("Only GOOD inventory can be packed");
    }
    if (source.containerId) {
      throw new BusinessException("Inventory is already in a container");
    }
    if (dto.quantity > source.quantity) {
      throw new BusinessException("Pack quantity exceeds available stock");
    }

    source.quantity -= dto.quantity;
    await this.inventoryRepo.save(source);

    const grain: BalanceGrain = {
      productId: source.productId,
      locationId: source.locationId,
      warehouseId: source.warehouseId,
      lpnId: source.lpnId ?? null,
      containerId: dto.containerId,
      inventoryStatus: source.inventoryStatus,
      batchNumber: source.batchNumber ?? null,
      expiryDate: source.expiryDate ?? null,
    };

    let target = await this.findBalance(grain);
    if (!target) {
      target = await this.createBalance(grain, dto.quantity);
    } else {
      target.quantity += dto.quantity;
      target = await this.inventoryRepo.save(target);
    }

    await this.writeLedger({
      warehouseId: source.warehouseId,
      productId: source.productId,
      inventoryId: source.id,
      lpnId: source.lpnId,
      transactionType: NSInventory.ETransactionType.PACK,
      quantity: -dto.quantity,
      fromLocationId: source.locationId,
      toLocationId: source.locationId,
      notes: dto.notes ?? null,
    });
    await this.writeLedger({
      warehouseId: source.warehouseId,
      productId: source.productId,
      inventoryId: target.id,
      lpnId: target.lpnId,
      transactionType: NSInventory.ETransactionType.PACK,
      quantity: dto.quantity,
      fromLocationId: source.locationId,
      toLocationId: source.locationId,
      notes: dto.notes ?? null,
    });

    return { source, target };
  }

  @Transactional()
  async hold(dto: HoldInventoryDto) {
    const inventory = await this.detail(dto.inventoryId);
    if (inventory.inventoryStatus !== NSInventory.EStatus.GOOD) {
      throw new BusinessException("Only GOOD inventory can be held");
    }
    const target =
      dto.targetStatus === NSInventory.EStatus.DAMAGED
        ? NSInventory.EStatus.DAMAGED
        : NSInventory.EStatus.QA_HOLD;

    inventory.inventoryStatus = target;
    const saved = await this.inventoryRepo.save(inventory);

    await this.writeLedger({
      warehouseId: saved.warehouseId,
      productId: saved.productId,
      inventoryId: saved.id,
      lpnId: saved.lpnId,
      transactionType: NSInventory.ETransactionType.HOLD,
      quantity: 0,
      notes: dto.reason,
    });

    return saved;
  }

  @Transactional()
  async release(dto: ReleaseInventoryDto) {
    const inventory = await this.detail(dto.inventoryId);
    if (
      inventory.inventoryStatus !== NSInventory.EStatus.QA_HOLD &&
      inventory.inventoryStatus !== NSInventory.EStatus.DAMAGED
    ) {
      throw new BusinessException(
        "Only QA_HOLD or DAMAGED inventory can be released",
      );
    }

    inventory.inventoryStatus = NSInventory.EStatus.GOOD;
    const saved = await this.inventoryRepo.save(inventory);

    await this.writeLedger({
      warehouseId: saved.warehouseId,
      productId: saved.productId,
      inventoryId: saved.id,
      lpnId: saved.lpnId,
      transactionType: NSInventory.ETransactionType.RELEASE,
      quantity: 0,
      notes: dto.notes,
    });

    return saved;
  }

  private async findBalance(grain: BalanceGrain) {
    const tenantId = clientSessionContext.tenantId;
    return this.inventoryRepo.findOne({
      where: {
        tenantId,
        warehouseId: grain.warehouseId,
        productId: grain.productId,
        locationId: grain.locationId,
        inventoryStatus: grain.inventoryStatus,
        batchNumber: grain.batchNumber ?? IsNull(),
        expiryDate: grain.expiryDate ?? IsNull(),
        lpnId: grain.lpnId ?? IsNull(),
        containerId: grain.containerId ?? IsNull(),
      } as any,
    });
  }

  private async createBalance(grain: BalanceGrain, quantity: number) {
    if (quantity < 0) {
      throw new BusinessException("Inventory quantity cannot be negative");
    }
    const tenantId = clientSessionContext.tenantId;
    return this.inventoryRepo.save(
      this.inventoryRepo.create({
        tenantId,
        warehouseId: grain.warehouseId,
        productId: grain.productId,
        locationId: grain.locationId,
        lpnId: grain.lpnId ?? null,
        containerId: grain.containerId ?? null,
        inventoryStatus: grain.inventoryStatus,
        batchNumber: grain.batchNumber ?? null,
        expiryDate: grain.expiryDate ?? null,
        quantity,
      }),
    );
  }

  private async assertProduct(productId: string) {
    const tenantId = clientSessionContext.tenantId;
    const product = await this.productRepo.findOne({
      where: { id: productId, tenantId },
    });
    if (!product) throw new BusinessException("Product not found");
    return product;
  }

  private async assertLocation(locationId: string) {
    const tenantId = clientSessionContext.tenantId;
    const location = await this.locationRepo.findOne({
      where: { id: locationId, tenantId },
    });
    if (!location) throw new BusinessException("Location not found");
    assertWarehouseAccess(location.warehouseId);
    return location;
  }

  private async assertLpnOptional(
    lpnId: string | undefined,
    warehouseId: string,
  ) {
    if (!lpnId) return;
    const tenantId = clientSessionContext.tenantId;
    const lpn = await this.lpnRepo.findOne({ where: { id: lpnId, tenantId } });
    if (!lpn) throw new BusinessException("LPN not found");
    if (lpn.warehouseId !== warehouseId) {
      throw new BusinessException("LPN warehouse mismatch");
    }
  }

  private async writeLedger(data: {
    warehouseId: string;
    productId: string;
    inventoryId?: string | null;
    lpnId?: string | null;
    transactionType: NSInventory.ETransactionType;
    quantity: number;
    fromLocationId?: string | null;
    toLocationId?: string | null;
    notes?: string | null;
  }) {
    const tenantId = clientSessionContext.tenantId;
    return this.txnRepo.save(
      this.txnRepo.create({
        tenantId,
        ...data,
      }),
    );
  }
}
