import { Injectable } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { IsNull } from "typeorm";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import { NSCycleCount, NSNumbering } from "~/common/enums";
import {
  CycleCountDetailRepo,
  CycleCountSessionRepo,
  InventoryRepo,
  LocationRepo,
  ProductRepo,
  WarehouseRepo,
} from "~/domains/primary";
import { clientSessionContext } from "../client-session.context";
import { assertWarehouseAccess } from "../@utils/warehouse-scope.util";
import { InventoryService } from "../inventory/inventory.service";
import { NumberingConfigService } from "../numbering-config/numbering-config.service";
import {
  AddCycleCountLineDto,
  CompleteCycleCountDto,
  CreateCycleCountSessionDto,
  ListCycleCountDto,
  SubmitCycleCountLineDto,
} from "./dto";

@Injectable()
export class CycleCountService {
  constructor(
    @InjectRepo(CycleCountSessionRepo)
    private readonly sessionRepo: CycleCountSessionRepo,
    @InjectRepo(CycleCountDetailRepo)
    private readonly detailRepo: CycleCountDetailRepo,
    @InjectRepo(InventoryRepo)
    private readonly inventoryRepo: InventoryRepo,
    @InjectRepo(LocationRepo)
    private readonly locationRepo: LocationRepo,
    @InjectRepo(ProductRepo)
    private readonly productRepo: ProductRepo,
    @InjectRepo(WarehouseRepo)
    private readonly warehouseRepo: WarehouseRepo,
    private readonly inventoryService: InventoryService,
    private readonly numberingConfigService: NumberingConfigService,
  ) {}

  list(params: ListCycleCountDto) {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };
    if (params.warehouseId) {
      assertWarehouseAccess(params.warehouseId);
      where.warehouseId = params.warehouseId;
    }
    if (params.status) where.status = params.status;

    return this.sessionRepo.findPagination(
      {
        where,
        relations: { warehouse: true, details: true },
        order: { createdDate: "DESC" },
      },
      params,
    );
  }

  async detail(id: string) {
    return this.findSessionOrFail(id, true);
  }

  @Transactional()
  async create(dto: CreateCycleCountSessionDto) {
    const tenantId = clientSessionContext.tenantId;
    assertWarehouseAccess(dto.warehouseId);

    const warehouse = await this.warehouseRepo.findOne({
      where: { id: dto.warehouseId, tenantId },
    });
    if (!warehouse) throw new BusinessException("Warehouse not found");

    const code =
      dto.code?.trim() ||
      (await this.numberingConfigService.nextReference(
        NSNumbering.EEntityType.CYCLE_COUNT,
        dto.warehouseId,
      ));

    const session = await this.sessionRepo.save(
      this.sessionRepo.create({
        tenantId,
        warehouseId: dto.warehouseId,
        code,
        name: dto.name,
        notes: dto.notes ?? null,
        status: NSCycleCount.ESessionStatus.DRAFT,
      }),
    );

    return this.detail(session.id!);
  }

  @Transactional()
  async addLine(sessionId: string, dto: AddCycleCountLineDto) {
    const session = await this.findSessionOrFail(sessionId);
    if (session.status !== NSCycleCount.ESessionStatus.DRAFT) {
      throw new BusinessException("Lines can only be added in DRAFT");
    }

    const grain = await this.resolveGrain(session.warehouseId, dto);

    const existing = await this.detailRepo.findOne({
      where: {
        tenantId: clientSessionContext.tenantId,
        sessionId: session.id,
        locationId: grain.locationId,
        productId: grain.productId,
        lpnId: grain.lpnId ?? IsNull(),
        batchNumber: grain.batchNumber ?? IsNull(),
      },
    });
    if (existing) {
      throw new BusinessException("Line already exists on this session");
    }

    await this.detailRepo.save(
      this.detailRepo.create({
        tenantId: clientSessionContext.tenantId,
        sessionId: session.id,
        inventoryId: grain.inventoryId,
        locationId: grain.locationId,
        productId: grain.productId,
        lpnId: grain.lpnId,
        batchNumber: grain.batchNumber,
        expiryDate: grain.expiryDate,
        systemQuantity: grain.systemQuantity,
        countedQuantity: 0,
        status: NSCycleCount.EDetailStatus.PENDING,
      }),
    );

    return this.detail(session.id!);
  }

  @Transactional()
  async start(sessionId: string) {
    const session = await this.findSessionOrFail(sessionId, true);
    if (session.status !== NSCycleCount.ESessionStatus.DRAFT) {
      throw new BusinessException("Only DRAFT sessions can be started");
    }
    if (!session.details?.length) {
      throw new BusinessException("Add at least one line before starting");
    }

    // Snapshot system qty at start so variance is vs locked baseline
    for (const line of session.details) {
      if (line.inventoryId) {
        const inv = await this.inventoryRepo.findOne({
          where: {
            id: line.inventoryId,
            tenantId: clientSessionContext.tenantId,
          },
        });
        line.systemQuantity = inv?.quantity ?? 0;
      } else {
        line.systemQuantity = await this.lookupSystemQty(session.warehouseId, line);
      }
      await this.detailRepo.save(line);
    }

    session.status = NSCycleCount.ESessionStatus.IN_PROGRESS;
    session.startedAt = new Date();
    await this.sessionRepo.save(session);
    return this.detail(session.id!);
  }

  @Transactional()
  async submitLine(sessionId: string, dto: SubmitCycleCountLineDto) {
    const session = await this.findSessionOrFail(sessionId);
    if (session.status !== NSCycleCount.ESessionStatus.IN_PROGRESS) {
      throw new BusinessException("Counts can only be submitted while IN_PROGRESS");
    }

    const line = await this.detailRepo.findOne({
      where: {
        id: dto.detailId,
        sessionId: session.id,
        tenantId: clientSessionContext.tenantId,
      },
    });
    if (!line) throw new BusinessException("Cycle count line not found");

    line.countedQuantity = dto.countedQuantity;
    line.varianceQuantity = dto.countedQuantity - line.systemQuantity;
    line.countedAt = new Date();
    line.notes = dto.notes ?? line.notes ?? null;
    line.status =
      line.varianceQuantity === 0
        ? NSCycleCount.EDetailStatus.COUNTED
        : NSCycleCount.EDetailStatus.VARIANCE;

    await this.detailRepo.save(line);
    return this.detail(session.id!);
  }

  @Transactional()
  async complete(sessionId: string, dto: CompleteCycleCountDto = {}) {
    const session = await this.findSessionOrFail(sessionId, true);
    if (session.status !== NSCycleCount.ESessionStatus.IN_PROGRESS) {
      throw new BusinessException("Only IN_PROGRESS sessions can be completed");
    }

    const pending = (session.details ?? []).filter(
      (d) => d.status === NSCycleCount.EDetailStatus.PENDING,
    );
    if (pending.length > 0 && !dto.forceCompleteWithPending) {
      throw new BusinessException(
        `Cannot complete: ${pending.length} line(s) not yet counted`,
      );
    }

    for (const line of session.details ?? []) {
      if (line.status === NSCycleCount.EDetailStatus.PENDING) continue;

      const variance =
        line.varianceQuantity ??
        line.countedQuantity - line.systemQuantity;
      line.varianceQuantity = variance;
      await this.detailRepo.save(line);

      if (variance === 0) continue;

      await this.inventoryService.adjust({
        inventoryId: line.inventoryId ?? undefined,
        productId: line.inventoryId ? undefined : line.productId,
        locationId: line.inventoryId ? undefined : line.locationId,
        lpnId: line.lpnId ?? undefined,
        batchNumber: line.batchNumber ?? undefined,
        expiryDate: line.expiryDate ?? undefined,
        delta: variance,
        notes: `Cycle count ${session.code} line ${line.id}`,
      });
    }

    session.status = NSCycleCount.ESessionStatus.COMPLETED;
    session.completedAt = new Date();
    await this.sessionRepo.save(session);
    return this.detail(session.id!);
  }

  @Transactional()
  async cancel(sessionId: string) {
    const session = await this.findSessionOrFail(sessionId);
    if (
      session.status === NSCycleCount.ESessionStatus.COMPLETED ||
      session.status === NSCycleCount.ESessionStatus.CANCELLED
    ) {
      throw new BusinessException("Session already closed");
    }

    session.status = NSCycleCount.ESessionStatus.CANCELLED;
    await this.sessionRepo.save(session);
    return this.detail(session.id!);
  }

  private async findSessionOrFail(id: string, withDetails = false) {
    const tenantId = clientSessionContext.tenantId;
    const session = await this.sessionRepo.findOne({
      where: { id, tenantId },
      relations: withDetails
        ? {
            warehouse: true,
            details: { location: true, product: true },
          }
        : { warehouse: true },
    });
    if (!session) throw new BusinessException("Cycle count session not found");
    assertWarehouseAccess(session.warehouseId);
    return session;
  }

  private async resolveGrain(warehouseId: string, dto: AddCycleCountLineDto) {
    const tenantId = clientSessionContext.tenantId;

    if (dto.inventoryId) {
      const inv = await this.inventoryRepo.findOne({
        where: { id: dto.inventoryId, tenantId },
      });
      if (!inv) throw new BusinessException("Inventory not found");
      if (inv.warehouseId !== warehouseId) {
        throw new BusinessException("Inventory not in session warehouse");
      }
      return {
        inventoryId: inv.id!,
        locationId: inv.locationId,
        productId: inv.productId,
        lpnId: inv.lpnId ?? null,
        batchNumber: inv.batchNumber ?? null,
        expiryDate: inv.expiryDate ?? null,
        systemQuantity: inv.quantity,
      };
    }

    if (!dto.locationId || !dto.productId) {
      throw new BusinessException(
        "inventoryId or (locationId + productId) is required",
      );
    }

    const location = await this.locationRepo.findOne({
      where: { id: dto.locationId, tenantId },
    });
    if (!location) throw new BusinessException("Location not found");
    if (location.warehouseId !== warehouseId) {
      throw new BusinessException("Location not in session warehouse");
    }

    const product = await this.productRepo.findOne({
      where: { id: dto.productId, tenantId },
    });
    if (!product) throw new BusinessException("Product not found");

    const where: Record<string, unknown> = {
      tenantId,
      warehouseId,
      locationId: dto.locationId,
      productId: dto.productId,
      lpnId: dto.lpnId ?? IsNull(),
      batchNumber: dto.batchNumber ?? IsNull(),
    };
    if (dto.expiryDate) where.expiryDate = dto.expiryDate;

    const inv = await this.inventoryRepo.findOne({ where });
    return {
      inventoryId: inv?.id ?? null,
      locationId: dto.locationId,
      productId: dto.productId,
      lpnId: dto.lpnId ?? null,
      batchNumber: dto.batchNumber ?? null,
      expiryDate: dto.expiryDate ?? null,
      systemQuantity: inv?.quantity ?? 0,
    };
  }

  private async lookupSystemQty(
    warehouseId: string,
    line: {
      locationId: string;
      productId: string;
      lpnId?: string | null;
      batchNumber?: string | null;
      expiryDate?: string | null;
    },
  ) {
    const where: Record<string, unknown> = {
      tenantId: clientSessionContext.tenantId,
      warehouseId,
      locationId: line.locationId,
      productId: line.productId,
      lpnId: line.lpnId ?? IsNull(),
      batchNumber: line.batchNumber ?? IsNull(),
    };
    if (line.expiryDate) where.expiryDate = line.expiryDate;
    const inv = await this.inventoryRepo.findOne({ where });
    return inv?.quantity ?? 0;
  }
}
