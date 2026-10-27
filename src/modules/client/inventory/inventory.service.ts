import { Inject, Injectable, Logger } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import * as ExcelJS from "exceljs";
import { IsNull } from "typeorm";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import { NSInventory, NSOutbound } from "~/common/enums";
import {
  InventoryAllocationRepo,
  InventoryRepo,
  InventoryTransactionRepo,
  LocationRepo,
  LpnRepo,
  ProductRepo,
} from "~/domains/primary";
import { InventoryEntity } from "~/domains/primary/inventory/inventory.entity";
import { StorageContract } from "~/modules/@share/contracts/storage.contract";
import { ExcelStreamingExportService } from "~/modules/@share/services/excel-streaming-export.service";
import { PagedExportRunnerService } from "~/modules/@share/services/paged-export-runner.service";
import { clientSessionContext } from "../client-session.context";
import {
  applyWarehouseScopeToWhere,
  assertWarehouseAccess,
} from "../@utils/warehouse-scope.util";
import {
  AdjustInventoryDto,
  HoldInventoryDto,
  ListInventoryDto,
  ListInventoryTransactionDto,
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

function isPgUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const driverError = (error as { driverError?: { code?: string } })
    .driverError;
  if (driverError?.code === "23505") return true;
  return (error as { code?: string }).code === "23505";
}

@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);

  constructor(
    @InjectRepo(InventoryRepo) private readonly inventoryRepo: InventoryRepo,
    @InjectRepo(InventoryTransactionRepo)
    private readonly txnRepo: InventoryTransactionRepo,
    @InjectRepo(InventoryAllocationRepo)
    private readonly allocationRepo: InventoryAllocationRepo,
    @InjectRepo(ProductRepo) private readonly productRepo: ProductRepo,
    @InjectRepo(LocationRepo) private readonly locationRepo: LocationRepo,
    @InjectRepo(LpnRepo) private readonly lpnRepo: LpnRepo,
    @Inject(StorageContract)
    private readonly storageService: StorageContract,
    private readonly streamingExportService: ExcelStreamingExportService,
    private readonly pagedRunner: PagedExportRunnerService,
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
      {
        where,
        relations: {
          warehouse: true,
          product: { baseUom: true },
          location: true,
          lpn: true,
        },
        order: { createdDate: "DESC" },
      },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );
  }

  async listTransactions(params: ListInventoryTransactionDto) {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };
    if (params.warehouseId) where.warehouseId = params.warehouseId;
    if (params.productId) where.productId = params.productId;
    if (params.transactionType) where.transactionType = params.transactionType;
    if (params.referenceType) where.referenceType = params.referenceType;
    applyWarehouseScopeToWhere(where);

    return this.txnRepo.findPagination(
      {
        where,
        relations: {
          warehouse: true,
          product: { baseUom: true },
          fromLocation: true,
          toLocation: true,
          inventory: true,
          lpn: true,
        },
        order: { createdDate: "DESC" },
      },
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

  async exportExcel(params: ListInventoryDto): Promise<{ fileUrl: string }> {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };
    if (params.warehouseId) where.warehouseId = params.warehouseId;
    if (params.productId) where.productId = params.productId;
    if (params.locationId) where.locationId = params.locationId;
    if (params.inventoryStatus) where.inventoryStatus = params.inventoryStatus;
    applyWarehouseScopeToWhere(where);

    const totalCount = await this.inventoryRepo.count({ where } as any);
    const threshold = 500;

    this.logger.log(
      `[exportExcel] totalCount=${totalCount}, threshold=${threshold}, mode=${totalCount > threshold ? "STREAMING" : "IN_MEMORY"}`,
    );

    const COLUMNS: Partial<ExcelJS.Column>[] = [
      { header: "STT", key: "stt", width: 8 },
      { header: "Kho hàng", key: "warehouseName", width: 22 },
      { header: "Mã vị trí", key: "locationCode", width: 18 },
      { header: "Mã SKU", key: "sku", width: 20 },
      { header: "Tên sản phẩm", key: "productName", width: 30 },
      { header: "Đơn vị tính", key: "uom", width: 15 },
      { header: "Mã LPN", key: "lpnCode", width: 18 },
      { header: "Số lượng tồn", key: "quantity", width: 14 },
      { header: "Trạng thái", key: "status", width: 16 },
      { header: "Số lô (Batch)", key: "batchNumber", width: 18 },
      { header: "Hạn sử dụng", key: "expiryDate", width: 16 },
      { header: "Cập nhật cuối", key: "updatedDate", width: 20 },
    ];

    const mapInventoryToRow = (item: InventoryEntity, index: number) => ({
      stt: index + 1,
      warehouseName: item.warehouse?.name || item.warehouse?.code || "",
      locationCode: item.location?.code || "",
      sku: item.product?.sku || "",
      productName: item.product?.name || "",
      uom: item.product?.baseUom?.name || item.product?.baseUom?.abbreviation || "",
      lpnCode: item.lpn?.lpnNumber || "",
      quantity: item.quantity,
      status: item.inventoryStatus,
      batchNumber: item.batchNumber || "-",
      expiryDate: item.expiryDate || "-",
      updatedDate: item.updatedDate
        ? new Date(item.updatedDate).toISOString().replace("T", " ").slice(0, 19)
        : "",
    });

    const uploadName = `inventory/TonKho_${Date.now()}.xlsx`;

    // MODE 1: Streaming S3 cho dữ liệu lớn (> threshold)
    if (totalCount > threshold) {
      this.logger.log(`[exportExcel] Starting streaming export — batchSize=500`);
      return this.streamingExportService.createAndUpload({
        sheetName: "TonKho",
        filePrefix: "inventory_export",
        uploadName,
        columns: COLUMNS,
        writer: async (worksheet) => {
          let globalIndex = 0;
          await this.pagedRunner.run<InventoryEntity>({
            batchSize: 500,
            fetchPage: (pageIndex, pageSize) =>
              this.inventoryRepo.find({
                where: where as any,
                relations: {
                  warehouse: true,
                  product: { baseUom: true },
                  location: true,
                  lpn: true,
                },
                order: { createdDate: "DESC" },
                skip: (pageIndex - 1) * pageSize,
                take: pageSize,
              }),
            onPage: async (items) => {
              for (const item of items) {
                worksheet.addRow(mapInventoryToRow(item, globalIndex++)).commit();
              }
            },
          });
        },
      });
    }

    // MODE 2: In-memory cho dữ liệu nhỏ (<= threshold)
    this.logger.log(`[exportExcel] Starting in-memory export`);
    const items = await this.inventoryRepo.find({
      where: where as any,
      relations: {
        warehouse: true,
        product: { baseUom: true },
        location: true,
        lpn: true,
      },
      order: { createdDate: "DESC" },
    });

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("TonKho");
    worksheet.columns = COLUMNS as ExcelJS.Column[];

    items.forEach((item, index) => {
      worksheet.addRow(mapInventoryToRow(item, index));
    });

    const buffer = (await workbook.xlsx.writeBuffer()) as unknown as Buffer;
    const { key } = await this.storageService.upload(buffer, uploadName);
    const signedUrl = await this.storageService.getSignedUrl(key, 300);

    return { fileUrl: signedUrl };
  }

  /** Single facade entry for qty changes — always writes ADJUSTMENT ledger. */
  @Transactional()
  async adjust(dto: AdjustInventoryDto) {
    if (!Number.isInteger(dto.delta) || dto.delta === 0) {
      throw new BusinessException("Delta must be a non-zero integer");
    }

    let inventory: InventoryEntity;

    if (dto.inventoryId) {
      inventory = await this.lockRow(dto.inventoryId);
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
        (await this.findBalance(grain, true)) ??
        (await this.createBalance(grain, 0));
    }

    if (dto.delta < 0) {
      const reserved = await this.reservedQty(inventory.id!);
      const available = inventory.quantity - reserved;
      if (Math.abs(dto.delta) > available) {
        throw new BusinessException(
          "Adjustment exceeds available (unreserved) stock",
        );
      }
    }

    const beforeQty = inventory.quantity;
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
      beforeQty,
      afterQty: nextQty,
      fromLocationId: dto.delta < 0 ? saved.locationId : null,
      toLocationId: dto.delta > 0 ? saved.locationId : null,
      notes: dto.notes,
    });

    return saved;
  }

  @Transactional()
  async move(
    dto: MoveInventoryDto,
    options?: { consumeReserved?: boolean },
  ) {
    const source = await this.lockRow(dto.inventoryId);
    if (source.inventoryStatus !== NSInventory.EStatus.GOOD) {
      throw new BusinessException("Only GOOD inventory can be moved");
    }

    const reserved = await this.reservedQty(source.id!);
    const maxQty = options?.consumeReserved
      ? source.quantity
      : source.quantity - reserved;
    if (dto.quantity > maxQty) {
      throw new BusinessException("Move quantity exceeds available stock");
    }

    const toLocation = await this.assertLocation(dto.toLocationId);
    if (toLocation.warehouseId !== source.warehouseId) {
      throw new BusinessException("Cannot move inventory across warehouses");
    }
    if (toLocation.id === source.locationId) {
      throw new BusinessException("Source and target location must differ");
    }

    const sourceBefore = source.quantity;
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

    let target = await this.findBalance(grain, true);
    const targetBefore = target?.quantity ?? 0;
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
      beforeQty: sourceBefore,
      afterQty: sourceBefore - dto.quantity,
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
      beforeQty: targetBefore,
      afterQty: targetBefore + dto.quantity,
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

    const source = await this.lockRow(dto.inventoryId);
    if (source.inventoryStatus !== NSInventory.EStatus.GOOD) {
      throw new BusinessException("Only GOOD inventory can be packed");
    }
    if (source.containerId) {
      throw new BusinessException("Inventory is already in a container");
    }

    const reserved = await this.reservedQty(source.id!);
    const available = source.quantity - reserved;
    if (dto.quantity > available) {
      throw new BusinessException("Pack quantity exceeds available stock");
    }

    const sourceBefore = source.quantity;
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

    let target = await this.findBalance(grain, true);
    const targetBefore = target?.quantity ?? 0;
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
      beforeQty: sourceBefore,
      afterQty: sourceBefore - dto.quantity,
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
      beforeQty: targetBefore,
      afterQty: targetBefore + dto.quantity,
      fromLocationId: source.locationId,
      toLocationId: source.locationId,
      notes: dto.notes ?? null,
    });

    return { source, target };
  }

  @Transactional()
  async hold(dto: HoldInventoryDto) {
    const inventory = await this.lockRow(dto.inventoryId);
    if (inventory.inventoryStatus !== NSInventory.EStatus.GOOD) {
      throw new BusinessException("Only GOOD inventory can be held");
    }
    const target =
      dto.targetStatus === NSInventory.EStatus.DAMAGED
        ? NSInventory.EStatus.DAMAGED
        : NSInventory.EStatus.QA_HOLD;

    const holdQty = dto.quantity ?? inventory.quantity;
    if (!Number.isInteger(holdQty) || holdQty < 1) {
      throw new BusinessException("Hold quantity must be a positive integer");
    }
    if (holdQty > inventory.quantity) {
      throw new BusinessException("Hold quantity exceeds available stock");
    }

    const reserved = await this.reservedQty(inventory.id!);
    const unreserved = inventory.quantity - reserved;
    if (unreserved <= 0) {
      throw new BusinessException(
        "Cannot hold quantity with outstanding ALLOCATED reservations",
      );
    }
    if (holdQty < inventory.quantity && holdQty > unreserved) {
      throw new BusinessException(
        "Cannot hold quantity with outstanding ALLOCATED reservations",
      );
    }

    if (holdQty === inventory.quantity && reserved > 0) {
      const unreserved = inventory.quantity - reserved;
      inventory.quantity = reserved;
      await this.inventoryRepo.save(inventory);

      const holdGrain: BalanceGrain = {
        productId: inventory.productId,
        locationId: inventory.locationId,
        warehouseId: inventory.warehouseId,
        lpnId: inventory.lpnId ?? null,
        containerId: inventory.containerId ?? null,
        inventoryStatus: target,
        batchNumber: inventory.batchNumber ?? null,
        expiryDate: inventory.expiryDate ?? null,
      };

      let holdRow = await this.findBalance(holdGrain, true);
      const holdBefore = holdRow?.quantity ?? 0;
      if (!holdRow) {
        holdRow = await this.createBalance(holdGrain, unreserved);
      } else {
        holdRow.quantity += unreserved;
        holdRow = await this.inventoryRepo.save(holdRow);
      }

      await this.writeLedger({
        warehouseId: holdRow.warehouseId,
        productId: holdRow.productId,
        inventoryId: holdRow.id,
        lpnId: holdRow.lpnId,
        transactionType: NSInventory.ETransactionType.HOLD,
        quantity: unreserved,
        beforeQty: holdBefore,
        afterQty: holdBefore + unreserved,
        notes: dto.reason,
      });

      return holdRow;
    }

    if (holdQty < inventory.quantity) {
      const sourceBefore = inventory.quantity;
      inventory.quantity -= holdQty;
      await this.inventoryRepo.save(inventory);

      const holdGrain: BalanceGrain = {
        productId: inventory.productId,
        locationId: inventory.locationId,
        warehouseId: inventory.warehouseId,
        lpnId: inventory.lpnId ?? null,
        containerId: inventory.containerId ?? null,
        inventoryStatus: target,
        batchNumber: inventory.batchNumber ?? null,
        expiryDate: inventory.expiryDate ?? null,
      };

      let holdRow = await this.findBalance(holdGrain, true);
      const holdBefore = holdRow?.quantity ?? 0;
      if (!holdRow) {
        holdRow = await this.createBalance(holdGrain, holdQty);
      } else {
        holdRow.quantity += holdQty;
        holdRow = await this.inventoryRepo.save(holdRow);
      }

      await this.writeLedger({
        warehouseId: inventory.warehouseId,
        productId: inventory.productId,
        inventoryId: inventory.id,
        lpnId: inventory.lpnId,
        transactionType: NSInventory.ETransactionType.HOLD,
        quantity: -holdQty,
        beforeQty: sourceBefore,
        afterQty: sourceBefore - holdQty,
        notes: dto.reason,
      });
      await this.writeLedger({
        warehouseId: holdRow.warehouseId,
        productId: holdRow.productId,
        inventoryId: holdRow.id,
        lpnId: holdRow.lpnId,
        transactionType: NSInventory.ETransactionType.HOLD,
        quantity: holdQty,
        beforeQty: holdBefore,
        afterQty: holdBefore + holdQty,
        notes: dto.reason,
      });

      return holdRow;
    }

    inventory.inventoryStatus = target;
    const saved = await this.inventoryRepo.save(inventory);

    await this.writeLedger({
      warehouseId: saved.warehouseId,
      productId: saved.productId,
      inventoryId: saved.id,
      lpnId: saved.lpnId,
      transactionType: NSInventory.ETransactionType.HOLD,
      quantity: 0,
      beforeQty: saved.quantity,
      afterQty: saved.quantity,
      notes: dto.reason,
    });

    return saved;
  }

  @Transactional()
  async release(dto: ReleaseInventoryDto) {
    const inventory = await this.lockRow(dto.inventoryId);
    if (
      inventory.inventoryStatus !== NSInventory.EStatus.QA_HOLD &&
      inventory.inventoryStatus !== NSInventory.EStatus.DAMAGED
    ) {
      throw new BusinessException(
        "Only QA_HOLD or DAMAGED inventory can be released",
      );
    }

    const goodGrain: BalanceGrain = {
      productId: inventory.productId,
      locationId: inventory.locationId,
      warehouseId: inventory.warehouseId,
      lpnId: inventory.lpnId ?? null,
      containerId: inventory.containerId ?? null,
      inventoryStatus: NSInventory.EStatus.GOOD,
      batchNumber: inventory.batchNumber ?? null,
      expiryDate: inventory.expiryDate ?? null,
    };

    const existingGood = await this.findBalance(goodGrain, true);
    if (existingGood && existingGood.id !== inventory.id) {
      const goodBefore = existingGood.quantity;
      existingGood.quantity += inventory.quantity;
      await this.inventoryRepo.save(existingGood);

      await this.writeLedger({
        warehouseId: inventory.warehouseId,
        productId: inventory.productId,
        inventoryId: existingGood.id,
        lpnId: inventory.lpnId,
        transactionType: NSInventory.ETransactionType.RELEASE,
        quantity: inventory.quantity,
        beforeQty: goodBefore,
        afterQty: goodBefore + inventory.quantity,
        notes: dto.notes,
      });

      inventory.quantity = 0;
      await this.inventoryRepo.remove(inventory);
      return existingGood;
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
      beforeQty: saved.quantity,
      afterQty: saved.quantity,
      notes: dto.notes,
    });

    return saved;
  }

  private async lockRow(id: string): Promise<InventoryEntity> {
    const tenantId = clientSessionContext.tenantId;
    const row = await this.inventoryRepo.findOne({
      where: { id, tenantId },
      lock: { mode: "pessimistic_write" },
    });
    if (!row) throw new BusinessException("Inventory not found");
    assertWarehouseAccess(row.warehouseId);
    return row;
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

  private async findBalance(grain: BalanceGrain, lock = false) {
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
      ...(lock ? { lock: { mode: "pessimistic_write" as const } } : {}),
    });
  }

  private async createBalance(grain: BalanceGrain, quantity: number) {
    if (quantity < 0) {
      throw new BusinessException("Inventory quantity cannot be negative");
    }
    const tenantId = clientSessionContext.tenantId;
    try {
      return await this.inventoryRepo.save(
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
    } catch (error) {
      if (!isPgUniqueViolation(error)) throw error;
      const existing = await this.findBalance(grain, true);
      if (existing) return existing;
      throw error;
    }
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
    beforeQty?: number | null;
    afterQty?: number | null;
    fromLocationId?: string | null;
    toLocationId?: string | null;
    notes?: string | null;
    referenceType?: string | null;
    referenceId?: string | null;
  }) {
    const tenantId = clientSessionContext.tenantId;
    const parsed = this.parseReference(data.notes);
    return this.txnRepo.save(
      this.txnRepo.create({
        tenantId,
        ...data,
        referenceType: data.referenceType ?? parsed.referenceType ?? null,
        referenceId: data.referenceId ?? parsed.referenceId ?? null,
      }),
    );
  }

  private parseReference(notes?: string | null): {
    referenceType?: string;
    referenceId?: string;
  } {
    if (!notes) return {};
    const match = notes.match(/^([A-Z_]+):(.+)$/);
    if (!match) return {};
    const referenceType = match[1];
    const referenceId = match[2];
    const uuidLike =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        referenceId,
      )
        ? referenceId
        : undefined;
    return { referenceType, referenceId: uuidLike };
  }
}
