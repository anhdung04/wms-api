import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { NSBilling } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { CustomerEntity } from "~/domains/primary/customer/customer.entity";
import { WarehouseEntity } from "~/domains/primary/warehouse/warehouse.entity";

@Entity("contracts")
export class ContractEntity extends PrimaryBaseEntity {
  @ApiProperty({ example: "CTR-2026-001" })
  @Column({ type: "varchar", length: 50 })
  @Index()
  contractNumber: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  customerId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  warehouseId: string;

  @ApiProperty({ enum: NSBilling.EContractStatus })
  @Column({ type: "varchar", default: NSBilling.EContractStatus.ACTIVE })
  status: NSBilling.EContractStatus;

  /** Storage fee per inventory unit per snapshot (MVP). */
  @ApiProperty({ example: 1000 })
  @Column({ type: "numeric", precision: 14, scale: 2, default: 0 })
  storageRatePerUnit: number;

  /** Handling fee per inbound/outbound event unit (MVP). */
  @ApiProperty({ example: 500 })
  @Column({ type: "numeric", precision: 14, scale: 2, default: 0 })
  handlingRatePerUnit: number;

  @ApiProperty({ example: "VND" })
  @Column({ type: "varchar", length: 3, default: "VND" })
  currency: string;

  @ApiProperty({ example: "2026-01-01" })
  @Column({ type: "date" })
  effectiveFrom: string;

  @ApiPropertyOptional({ example: "2026-12-31" })
  @Column({ type: "date", nullable: true })
  effectiveTo?: string | null;

  @ApiPropertyOptional()
  @Column({ type: "text", nullable: true })
  note?: string | null;

  @ApiPropertyOptional({ type: [String], description: "Tài liệu / hợp đồng đính kèm" })
  @Column({ type: "jsonb", nullable: true, default: () => "'[]'" })
  documents?: string[];


  @ManyToOne(() => CustomerEntity)
  @JoinColumn({ name: "customerId" })
  customer: CustomerEntity;

  @ManyToOne(() => WarehouseEntity)
  @JoinColumn({ name: "warehouseId" })
  warehouse: WarehouseEntity;
}
