import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { NSBilling } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { ContractEntity } from "~/domains/primary/contract/contract.entity";
import { InvoiceEntity } from "~/domains/primary/invoice/invoice.entity";

@Entity("billing_events")
export class BillingEventEntity extends PrimaryBaseEntity {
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

  @ApiProperty({ enum: NSBilling.EBillingEventType })
  @Column({ type: "varchar" })
  eventType: NSBilling.EBillingEventType;

  @ApiProperty({ example: 100 })
  @Column({ type: "numeric", precision: 14, scale: 2, default: 0 })
  quantity: number;

  @ApiProperty({ example: 1000 })
  @Column({ type: "numeric", precision: 14, scale: 2, default: 0 })
  unitAmount: number;

  @ApiProperty({ example: 100000 })
  @Column({ type: "numeric", precision: 14, scale: 2, default: 0 })
  amount: number;

  @ApiProperty()
  @Column({ type: "timestamptz" })
  @Index()
  occurredAt: Date;

  @ApiPropertyOptional()
  @Column({ type: "varchar", length: 50, nullable: true })
  referenceType?: string | null;

  @ApiPropertyOptional()
  @Column({ type: "uuid", nullable: true })
  referenceId?: string | null;

  @ApiPropertyOptional()
  @Column({ type: "uuid", nullable: true })
  @Index()
  invoiceId?: string | null;

  @ApiPropertyOptional()
  @Column({ type: "text", nullable: true })
  note?: string | null;

  @ManyToOne(() => ContractEntity)
  @JoinColumn({ name: "contractId" })
  contract: ContractEntity;

  @ManyToOne(() => InvoiceEntity, { nullable: true })
  @JoinColumn({ name: "invoiceId" })
  invoice?: InvoiceEntity | null;
}
