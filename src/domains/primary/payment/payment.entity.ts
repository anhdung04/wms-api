import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { InvoiceEntity } from "~/domains/primary/invoice/invoice.entity";

@Entity("payments")
export class PaymentEntity extends PrimaryBaseEntity {
  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  invoiceId: string;

  @ApiProperty({ example: 150000 })
  @Column({ type: "numeric", precision: 14, scale: 2 })
  amount: number;

  @ApiProperty()
  @Column({ type: "timestamptz" })
  paidAt: Date;

  @ApiPropertyOptional({ example: "BANK_TRANSFER" })
  @Column({ type: "varchar", length: 50, nullable: true })
  method?: string | null;

  @ApiPropertyOptional({ example: "TXN-001" })
  @Column({ type: "varchar", length: 100, nullable: true })
  reference?: string | null;

  @ApiPropertyOptional()
  @Column({ type: "text", nullable: true })
  note?: string | null;

  @ManyToOne(() => InvoiceEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "invoiceId" })
  invoice: InvoiceEntity;
}
