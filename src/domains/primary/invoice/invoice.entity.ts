import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { NSBilling } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { ContractEntity } from "~/domains/primary/contract/contract.entity";
import { CustomerEntity } from "~/domains/primary/customer/customer.entity";
import { WarehouseEntity } from "~/domains/primary/warehouse/warehouse.entity";

@Entity("invoices")
export class InvoiceEntity extends PrimaryBaseEntity {
  @ApiProperty({ example: "INV-20260808-001" })
  @Column({ type: "varchar", length: 50 })
  @Index()
  invoiceNumber: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  contractId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  customerId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  warehouseId: string;

  @ApiProperty({ example: "2026-08-01" })
  @Column({ type: "date" })
  periodStart: string;

  @ApiProperty({ example: "2026-08-31" })
  @Column({ type: "date" })
  periodEnd: string;

  @ApiProperty({ enum: NSBilling.EInvoiceStatus })
  @Column({ type: "varchar", default: NSBilling.EInvoiceStatus.DRAFT })
  status: NSBilling.EInvoiceStatus;

  @ApiProperty({ example: 150000 })
  @Column({ type: "numeric", precision: 14, scale: 2, default: 0 })
  subtotal: number;

  @ApiProperty({ example: 150000 })
  @Column({ type: "numeric", precision: 14, scale: 2, default: 0 })
  total: number;

  @ApiProperty({ example: "VND" })
  @Column({ type: "varchar", length: 3, default: "VND" })
  currency: string;

  @ApiPropertyOptional()
  @Column({ type: "timestamptz", nullable: true })
  issuedAt?: Date | null;

  @ApiPropertyOptional()
  @Column({ type: "text", nullable: true })
  note?: string | null;

  @ManyToOne(() => ContractEntity)
  @JoinColumn({ name: "contractId" })
  contract: ContractEntity;

  @ManyToOne(() => CustomerEntity)
  @JoinColumn({ name: "customerId" })
  customer: CustomerEntity;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: "warehouseId" })
  warehouse: WarehouseEntity;
}
