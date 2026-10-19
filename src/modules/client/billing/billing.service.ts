import { Injectable, Logger } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { Between, IsNull } from "typeorm";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import { NSBilling, NSInventory } from "~/common/enums";
import {
  BillingEventRepo,
  ContractRepo,
  CustomerRepo,
  InventoryRepo,
  InvoiceRepo,
  PaymentRepo,
  StorageSnapshotRepo,
  WarehouseRepo,
} from "~/domains/primary";
import { ContractEntity } from "~/domains/primary/contract/contract.entity";
import { InventoryEntity } from "~/domains/primary/inventory/inventory.entity";
import { clientSessionContext } from "../client-session.context";
import {
  applyWarehouseScopeToWhere,
  assertWarehouseAccess,
} from "../@utils/warehouse-scope.util";
import {
  CreateContractDto,
  CreatePaymentDto,
  GenerateInvoiceDto,
  ListBillingEventDto,
  ListContractDto,
  ListInvoiceDto,
} from "./dto";

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);

  constructor(
    @InjectRepo(ContractRepo) private readonly contractRepo: ContractRepo,
    @InjectRepo(BillingEventRepo)
    private readonly billingEventRepo: BillingEventRepo,
    @InjectRepo(InvoiceRepo) private readonly invoiceRepo: InvoiceRepo,
    @InjectRepo(PaymentRepo) private readonly paymentRepo: PaymentRepo,
    @InjectRepo(CustomerRepo) private readonly customerRepo: CustomerRepo,
    @InjectRepo(WarehouseRepo) private readonly warehouseRepo: WarehouseRepo,
    @InjectRepo(InventoryRepo) private readonly inventoryRepo: InventoryRepo,
    @InjectRepo(StorageSnapshotRepo)
    private readonly storageSnapshotRepo: StorageSnapshotRepo,
  ) {}

  async listContracts(params: ListContractDto) {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };
    if (params.customerId) where.customerId = params.customerId;
    if (params.warehouseId) where.warehouseId = params.warehouseId;
    if (params.status) where.status = params.status;
    applyWarehouseScopeToWhere(where);

    return this.contractRepo.findPagination(
      { where, order: { createdDate: "DESC" } },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );
  }

  async contractDetail(id: string) {
    return this.findContractOrFail(id, { customer: true, warehouse: true });
  }

  @Transactional()
  async createContract(dto: CreateContractDto) {
    const tenantId = clientSessionContext.tenantId;
    assertWarehouseAccess(dto.warehouseId);

    const customer = await this.customerRepo.findOne({
      where: { id: dto.customerId, tenantId },
    });
    if (!customer) throw new BusinessException("Customer not found");

    const warehouse = await this.warehouseRepo.findOne({
      where: { id: dto.warehouseId, tenantId },
    });
    if (!warehouse) throw new BusinessException("Warehouse not found");

    const existing = await this.contractRepo.findOne({
      where: { tenantId, contractNumber: dto.contractNumber },
    });
    if (existing) {
      throw new BusinessException("Contract number already exists");
    }

    const activeDup = await this.contractRepo.findOne({
      where: {
        tenantId,
        customerId: dto.customerId,
        warehouseId: dto.warehouseId,
        status: NSBilling.EContractStatus.ACTIVE,
      },
    });
    if (activeDup) {
      throw new BusinessException(
        "Active contract already exists for this customer and warehouse",
      );
    }

    return this.contractRepo.save(
      this.contractRepo.create({
        tenantId,
        contractNumber: dto.contractNumber,
        customerId: dto.customerId,
        warehouseId: dto.warehouseId,
        status: NSBilling.EContractStatus.ACTIVE,
        storageRatePerUnit: dto.storageRatePerUnit,
        handlingRatePerUnit: dto.handlingRatePerUnit,
        currency: dto.currency ?? "VND",
        effectiveFrom: dto.effectiveFrom,
        effectiveTo: dto.effectiveTo ?? null,
        note: dto.note ?? null,
        documents: dto.documents ?? [],
      }),
    );

  }

  async listEvents(params: ListBillingEventDto) {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };
    if (params.contractId) where.contractId = params.contractId;
    if (params.eventType) where.eventType = params.eventType;
    applyWarehouseScopeToWhere(where);

    return this.billingEventRepo.findPagination(
      { where, order: { occurredAt: "DESC" } },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );
  }

  async listInvoices(params: ListInvoiceDto) {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };
    if (params.contractId) where.contractId = params.contractId;
    if (params.status) where.status = params.status;
    applyWarehouseScopeToWhere(where);

    return this.invoiceRepo.findPagination(
      { where, order: { createdDate: "DESC" } },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );
  }

  async invoiceDetail(id: string) {
    const tenantId = clientSessionContext.tenantId;
    const invoice = await this.invoiceRepo.findOne({
      where: { id, tenantId },
      relations: { contract: true, customer: true, warehouse: true },
    });
    if (!invoice) throw new BusinessException("Invoice not found");
    assertWarehouseAccess(invoice.warehouseId);

    const events = await this.billingEventRepo.find({
      where: { tenantId, invoiceId: id },
      order: { occurredAt: "ASC" },
    });
    const payments = await this.paymentRepo.find({
      where: { tenantId, invoiceId: id },
      order: { paidAt: "ASC" },
    });

    return { ...invoice, events, payments };
  }

  /** Roll uninvoiced events in period into an ISSUED invoice. */
  @Transactional()
  async generateInvoice(dto: GenerateInvoiceDto) {
    if (dto.periodStart > dto.periodEnd) {
      throw new BusinessException("periodStart must be <= periodEnd");
    }

    const contract = await this.findContractOrFail(dto.contractId);
    const tenantId = clientSessionContext.tenantId;

    const periodStart = new Date(`${dto.periodStart}T00:00:00.000Z`);
    const periodEnd = new Date(`${dto.periodEnd}T23:59:59.999Z`);

    const events = await this.billingEventRepo.find({
      where: {
        tenantId,
        contractId: contract.id,
        invoiceId: IsNull(),
        occurredAt: Between(periodStart, periodEnd),
      },
      order: { occurredAt: "ASC" },
    });

    if (events.length === 0) {
      throw new BusinessException("No uninvoiced billing events in period");
    }

    const subtotal = events.reduce(
      (sum, event) => sum + Number(event.amount),
      0,
    );
    const invoiceNumber = `INV-${dto.periodEnd.replace(/-/g, "")}-${Date.now()
      .toString(36)
      .toUpperCase()
      .slice(-6)}`;

    const invoice = await this.invoiceRepo.save(
      this.invoiceRepo.create({
        tenantId,
        invoiceNumber,
        contractId: contract.id,
        customerId: contract.customerId,
        warehouseId: contract.warehouseId,
        periodStart: dto.periodStart,
        periodEnd: dto.periodEnd,
        status: NSBilling.EInvoiceStatus.ISSUED,
        subtotal,
        total: subtotal,
        currency: contract.currency,
        issuedAt: new Date(),
      }),
    );

    for (const event of events) {
      event.invoiceId = invoice.id;
      await this.billingEventRepo.save(event);
    }

    return this.invoiceDetail(invoice.id!);
  }

  @Transactional()
  async createPayment(dto: CreatePaymentDto) {
    const tenantId = clientSessionContext.tenantId;
    const invoice = await this.invoiceRepo.findOne({
      where: { id: dto.invoiceId, tenantId },
    });
    if (!invoice) throw new BusinessException("Invoice not found");
    assertWarehouseAccess(invoice.warehouseId);

    if (
      invoice.status !== NSBilling.EInvoiceStatus.ISSUED &&
      invoice.status !== NSBilling.EInvoiceStatus.PAID
    ) {
      throw new BusinessException(
        `Cannot pay invoice in status ${invoice.status}`,
      );
    }

    const payment = await this.paymentRepo.save(
      this.paymentRepo.create({
        tenantId,
        invoiceId: invoice.id,
        amount: dto.amount,
        paidAt: new Date(),
        method: dto.method ?? null,
        reference: dto.reference ?? null,
        note: dto.note ?? null,
      }),
    );

    const payments = await this.paymentRepo.find({
      where: { tenantId, invoiceId: invoice.id },
    });
    const paidTotal = payments.reduce((sum, row) => sum + Number(row.amount), 0);
    if (paidTotal >= Number(invoice.total)) {
      invoice.status = NSBilling.EInvoiceStatus.PAID;
      await this.invoiceRepo.save(invoice);
    }

    return payment;
  }

  /**
   * Manual / API trigger: snapshot active contracts for current tenant.
   * MVP: warehouse treated as dedicated to the contract customer.
   */
  @Transactional()
  async runStorageSnapshots(contractId?: string) {
    const tenantId = clientSessionContext.tenantId;
    if (!tenantId) throw new BusinessException("Tenant context required");

    const where: Record<string, unknown> = {
      tenantId,
      status: NSBilling.EContractStatus.ACTIVE,
    };
    if (contractId) {
      where.id = contractId;
      const contract = await this.findContractOrFail(contractId);
      return this.snapshotContracts([contract]);
    }

    const contracts = await this.contractRepo.find({ where });
    const scoped = contracts.filter((contract) => {
      if (!clientSessionContext.hasWarehouseScope) return true;
      return clientSessionContext.warehouseIds.includes(contract.warehouseId);
    });
    return this.snapshotContracts(scoped);
  }

  /** Cron path: all ACTIVE contracts across tenants (no request session). */
  @Transactional()
  async runSystemStorageSnapshots() {
    const contracts = await this.contractRepo.find({
      where: { status: NSBilling.EContractStatus.ACTIVE },
    });
    return this.snapshotContracts(contracts);
  }

  private async snapshotContracts(contracts: ContractEntity[]) {
    const created = [];
    const snapshotAt = this.utcMidnight(new Date());

    for (const contract of contracts) {
      const siblings = await this.contractRepo.find({
        where: {
          tenantId: contract.tenantId,
          warehouseId: contract.warehouseId,
          status: NSBilling.EContractStatus.ACTIVE,
        },
      });
      if (siblings.length !== 1) {
        this.logger.warn(
          `Skip storage snapshot: ${siblings.length} ACTIVE contracts for warehouse ${contract.warehouseId}`,
        );
        continue;
      }

      const existing = await this.billingEventRepo.findOne({
        where: {
          tenantId: contract.tenantId,
          contractId: contract.id,
          eventType: NSBilling.EBillingEventType.STORAGE_SNAPSHOT,
          occurredAt: snapshotAt,
        },
      });
      if (existing) continue;

      const balances = await this.inventoryRepo.find({
        where: {
          tenantId: contract.tenantId,
          warehouseId: contract.warehouseId,
          inventoryStatus: NSInventory.EStatus.GOOD,
        },
      });
      const quantity = balances.reduce(
        (sum, row) => sum + Number(row.quantity),
        0,
      );
      const unitAmount = Number(contract.storageRatePerUnit);
      const amount = quantity * unitAmount;

      const event = await this.billingEventRepo.save(
        this.billingEventRepo.create({
          tenantId: contract.tenantId,
          contractId: contract.id,
          customerId: contract.customerId,
          warehouseId: contract.warehouseId,
          eventType: NSBilling.EBillingEventType.STORAGE_SNAPSHOT,
          quantity,
          unitAmount,
          amount,
          occurredAt: snapshotAt,
          referenceType: "STORAGE_SNAPSHOT",
          referenceId: null,
          note: `Snapshot qty=${quantity}`,
        }),
      );
      await this.upsertProductSnapshots(contract, snapshotAt, balances);
      created.push(event);
    }

    return { count: created.length, events: created };
  }

  /**
   * Average Daily Storage (ADS): mean of daily total quantity from product-grain snapshots.
   */
  async getAverageDailyStorage(contractId: string, days = 30) {
    const contract = await this.findContractOrFail(contractId);
    const end = this.utcMidnight(new Date());
    const start = new Date(end);
    start.setUTCDate(start.getUTCDate() - Math.max(1, days) + 1);

    const periodStart = start.toISOString().slice(0, 10);
    const periodEnd = end.toISOString().slice(0, 10);

    const dailyTotals = await this.storageSnapshotRepo
      .createQueryBuilder("s")
      .select("s.snapshotDate", "snapshotDate")
      .addSelect("SUM(s.quantity)", "dailyQty")
      .where("s.tenantId = :tenantId", { tenantId: contract.tenantId })
      .andWhere("s.warehouseId = :warehouseId", {
        warehouseId: contract.warehouseId,
      })
      .andWhere("s.customerId = :customerId", {
        customerId: contract.customerId,
      })
      .andWhere("s.snapshotDate >= :periodStart", { periodStart })
      .andWhere("s.snapshotDate <= :periodEnd", { periodEnd })
      .groupBy("s.snapshotDate")
      .orderBy("s.snapshotDate", "ASC")
      .getRawMany<{ snapshotDate: string; dailyQty: string }>();

    const totalQuantity = dailyTotals.reduce(
      (sum, row) => sum + Number(row.dailyQty ?? 0),
      0,
    );
    const snapshotDays = dailyTotals.length;
    const averageDailyStorage =
      snapshotDays > 0 ? totalQuantity / snapshotDays : 0;

    return {
      contractId: contract.id,
      customerId: contract.customerId,
      warehouseId: contract.warehouseId,
      days,
      periodStart,
      periodEnd,
      snapshotDays,
      totalQuantity,
      averageDailyStorage,
      dailyTotals: dailyTotals.map((row) => ({
        snapshotDate: row.snapshotDate,
        quantity: Number(row.dailyQty ?? 0),
      })),
    };
  }

  private async upsertProductSnapshots(
    contract: ContractEntity,
    snapshotAt: Date,
    balances: InventoryEntity[],
  ) {
    const snapshotDate = snapshotAt.toISOString().slice(0, 10);
    const byProduct = new Map<string, number>();

    for (const row of balances) {
      const qty = Number(row.quantity);
      if (qty <= 0) continue;
      byProduct.set(row.productId, (byProduct.get(row.productId) ?? 0) + qty);
    }

    for (const [productId, quantity] of byProduct) {
      const existing = await this.storageSnapshotRepo.findOne({
        where: {
          tenantId: contract.tenantId,
          snapshotDate,
          warehouseId: contract.warehouseId,
          customerId: contract.customerId,
          productId,
        },
      });

      if (existing) {
        existing.quantity = quantity;
        await this.storageSnapshotRepo.save(existing);
        continue;
      }

      await this.storageSnapshotRepo.save(
        this.storageSnapshotRepo.create({
          tenantId: contract.tenantId,
          snapshotDate,
          warehouseId: contract.warehouseId,
          customerId: contract.customerId,
          productId,
          quantity,
        }),
      );
    }
  }

  private utcMidnight(date: Date): Date {
    return new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
    );
  }

  async recordHandlingEvent(params: {
    contract: ContractEntity;
    eventType:
      | NSBilling.EBillingEventType.INBOUND_RECEIVED
      | NSBilling.EBillingEventType.OUTBOUND_SHIPPED;
    quantity: number;
    referenceType: string;
    referenceId: string;
    note?: string;
  }) {
    const tenantId = params.contract.tenantId;

    // Idempotent listener: same reference must not create duplicate bill lines
    const existing = await this.billingEventRepo.findOne({
      where: {
        tenantId,
        eventType: params.eventType,
        referenceId: params.referenceId,
      },
    });
    if (existing) return existing;

    const quantity = Math.max(0, Number(params.quantity));
    const unitAmount = Number(params.contract.handlingRatePerUnit);
    const amount = quantity * unitAmount;

    return this.billingEventRepo.save(
      this.billingEventRepo.create({
        tenantId,
        contractId: params.contract.id,
        customerId: params.contract.customerId,
        warehouseId: params.contract.warehouseId,
        eventType: params.eventType,
        quantity,
        unitAmount,
        amount,
        occurredAt: new Date(),
        referenceType: params.referenceType,
        referenceId: params.referenceId,
        note: params.note ?? null,
      }),
    );
  }

  async findActiveContract(
    customerId: string,
    warehouseId: string,
    tenantId = clientSessionContext.tenantId,
  ) {
    return this.contractRepo.findOne({
      where: {
        tenantId,
        customerId,
        warehouseId,
        status: NSBilling.EContractStatus.ACTIVE,
      },
    });
  }

  async findSoleActiveContractByWarehouse(
    warehouseId: string,
    tenantId = clientSessionContext.tenantId,
  ) {
    const where: Record<string, unknown> = {
      warehouseId,
      status: NSBilling.EContractStatus.ACTIVE,
    };
    if (tenantId) where.tenantId = tenantId;

    const contracts = await this.contractRepo.find({ where });
    return contracts.length === 1 ? contracts[0] : null;
  }

  private async findContractOrFail(
    id: string,
    relations?: Record<string, unknown>,
  ) {
    const tenantId = clientSessionContext.tenantId;
    const contract = await this.contractRepo.findOne({
      where: { id, tenantId },
      relations,
    });
    if (!contract) throw new BusinessException("Contract not found");
    assertWarehouseAccess(contract.warehouseId);
    return contract;
  }
}
