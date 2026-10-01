import { Injectable } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { Transactional } from "typeorm-transactional";
import { In } from "typeorm";
import { RequestContext } from "~/@core/context";
import { BusinessException } from "~/@systems/exceptions";
import { KEY_SESSION_CONTEXT } from "~/common/constants";
import { NSInbound, NSOutbound } from "~/common/enums";
import {
  CustomerRepo,
  InboundItemRepo,
  InboundRepo,
  InventoryRepo,
  OutboundItemRepo,
  OutboundRepo,
  ProductRepo,
  SupplierRepo,
  UomRepo,
  WarehouseRepo,
} from "~/domains/primary";
import { clientSessionContext } from "../client/client-session.context";
import {
  PartnerCreateInboundDto,
  PartnerCreateOutboundDto,
  PartnerInventoryQueryDto,
} from "./dto";

/** Partner-facing mutations/reads; tenant comes from ApiKeyGuard → RequestContext. */
@Injectable()
export class PartnerService {
  constructor(
    @InjectRepo(InboundRepo) private readonly inboundRepo: InboundRepo,
    @InjectRepo(InboundItemRepo)
    private readonly inboundItemRepo: InboundItemRepo,
    @InjectRepo(OutboundRepo) private readonly outboundRepo: OutboundRepo,
    @InjectRepo(OutboundItemRepo)
    private readonly outboundItemRepo: OutboundItemRepo,
    @InjectRepo(InventoryRepo) private readonly inventoryRepo: InventoryRepo,
    @InjectRepo(WarehouseRepo) private readonly warehouseRepo: WarehouseRepo,
    @InjectRepo(ProductRepo) private readonly productRepo: ProductRepo,
    @InjectRepo(UomRepo) private readonly uomRepo: UomRepo,
    @InjectRepo(SupplierRepo) private readonly supplierRepo: SupplierRepo,
    @InjectRepo(CustomerRepo) private readonly customerRepo: CustomerRepo,
  ) {}

  async getContext() {
    const tenantId = this.requireTenant();
    const allowedIds = this.getScopedWarehouseIds();
    const warehouses = await this.warehouseRepo.find({
      where: {
        tenantId,
        ...(allowedIds?.length ? { id: In(allowedIds) } : {}),
      },
      order: { code: "ASC" },
      take: 100,
    });
    return {
      tenantId,
      warehouses: warehouses.map((w) => ({
        id: w.id,
        code: w.code,
        name: w.name,
        status: w.status,
      })),
    };
  }

  @Transactional()
  async createInbound(dto: PartnerCreateInboundDto) {
    const tenantId = this.requireTenant();
    await this.assertWarehouse(tenantId, dto.warehouseId);

    if (dto.supplierId) {
      const supplier = await this.supplierRepo.findOne({
        where: { id: dto.supplierId, tenantId },
      });
      if (!supplier) throw new BusinessException("Supplier not found");
    }

    const dup = await this.inboundRepo.findOne({
      where: {
        tenantId,
        warehouseId: dto.warehouseId,
        referenceNumber: dto.referenceNumber,
      },
    });
    if (dup) {
      throw new BusinessException(
        "Reference number already exists in this warehouse",
      );
    }

    for (const item of dto.items) {
      await this.assertProductUom(tenantId, item.productId, item.uomId);
    }

    const inbound = await this.inboundRepo.save(
      this.inboundRepo.create({
        tenantId,
        referenceNumber: dto.referenceNumber,
        warehouseId: dto.warehouseId,
        supplierId: dto.supplierId ?? null,
        plannedArrivalDate: dto.plannedArrivalDate ?? null,
        note: dto.note ?? null,
        status: NSInbound.EInboundStatus.PLANNED,
      }),
    );

    for (const item of dto.items) {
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

    return this.getInbound(inbound.id!);
  }

  async getInbound(id: string) {
    const tenantId = this.requireTenant();
    const inbound = await this.inboundRepo.findOne({
      where: { id, tenantId },
      relations: { items: true, warehouse: true, supplier: true },
    });
    if (!inbound) throw new BusinessException("Inbound not found");
    this.assertWarehouseAllowed(inbound.warehouseId);
    return inbound;
  }

  @Transactional()
  async createOutbound(dto: PartnerCreateOutboundDto) {
    const tenantId = this.requireTenant();
    await this.assertWarehouse(tenantId, dto.warehouseId);

    if (dto.customerId) {
      const customer = await this.customerRepo.findOne({
        where: { id: dto.customerId, tenantId },
      });
      if (!customer) throw new BusinessException("Customer not found");
    }

    const dup = await this.outboundRepo.findOne({
      where: {
        tenantId,
        warehouseId: dto.warehouseId,
        referenceNumber: dto.referenceNumber,
      },
    });
    if (dup) {
      throw new BusinessException(
        "Reference number already exists in this warehouse",
      );
    }

    for (const item of dto.items) {
      await this.assertProductUom(tenantId, item.productId, item.uomId);
    }

    const outbound = await this.outboundRepo.save(
      this.outboundRepo.create({
        tenantId,
        referenceNumber: dto.referenceNumber,
        warehouseId: dto.warehouseId,
        customerId: dto.customerId ?? null,
        requestedShipDate: dto.requestedShipDate ?? null,
        note: dto.note ?? null,
        status: NSOutbound.EOutboundStatus.PENDING,
      }),
    );

    for (const item of dto.items) {
      await this.outboundItemRepo.save(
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
      );
    }

    return this.getOutbound(outbound.id!);
  }

  async getOutbound(id: string) {
    const tenantId = this.requireTenant();
    const outbound = await this.outboundRepo.findOne({
      where: { id, tenantId },
      relations: { items: true, warehouse: true, customer: true },
    });
    if (!outbound) throw new BusinessException("Outbound not found");
    this.assertWarehouseAllowed(outbound.warehouseId);
    return outbound;
  }

  async listInventory(params: PartnerInventoryQueryDto) {
    const tenantId = this.requireTenant();
    const allowedIds = this.getScopedWarehouseIds();

    if (allowedIds?.length && !params.warehouseId) {
      throw new BusinessException(
        "warehouseId is required when API key is warehouse-scoped",
      );
    }

    const where: Record<string, unknown> = { tenantId };
    if (params.warehouseId) {
      this.assertWarehouseAllowed(params.warehouseId);
      where.warehouseId = params.warehouseId;
    } else if (allowedIds?.length) {
      where.warehouseId = In(allowedIds);
    }
    if (params.productId) where.productId = params.productId;

    return this.inventoryRepo.findPagination(
      {
        where,
        relations: { product: true, location: true, warehouse: true },
        order: { createdDate: "DESC" },
      },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );
  }

  private requireTenant(): string {
    const tenantId = clientSessionContext.tenantId;
    if (!tenantId) throw new BusinessException("Tenant context missing");
    return tenantId;
  }

  private async assertWarehouse(tenantId: string, warehouseId: string) {
    const warehouse = await this.warehouseRepo.findOne({
      where: { id: warehouseId, tenantId },
    });
    if (!warehouse) throw new BusinessException("Warehouse not found");
    this.assertWarehouseAllowed(warehouseId);
  }

  /** null = unrestricted (all tenant warehouses) */
  private getScopedWarehouseIds(): string[] | null {
    const ids = RequestContext.getAttribute<string[]>(
      KEY_SESSION_CONTEXT.API_KEY_WAREHOUSE_IDS,
    );
    if (!ids?.length) return null;
    return ids;
  }

  private assertWarehouseAllowed(warehouseId: string): void {
    const allowed = this.getScopedWarehouseIds();
    if (allowed && !allowed.includes(warehouseId)) {
      throw new BusinessException("Warehouse not allowed for this API key");
    }
  }

  private async assertProductUom(
    tenantId: string,
    productId: string,
    uomId: string,
  ) {
    const product = await this.productRepo.findOne({
      where: { id: productId, tenantId },
    });
    if (!product) throw new BusinessException(`Product not found: ${productId}`);
    const uom = await this.uomRepo.findOne({ where: { id: uomId, tenantId } });
    if (!uom) throw new BusinessException(`UOM not found: ${uomId}`);
  }
}
