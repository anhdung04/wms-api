import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { ProductEntity } from "~/domains/primary/product/product.entity";
import { UomEntity } from "~/domains/primary/uom/uom.entity";
import { InboundEntity } from "./inbound.entity";

@Entity("inbound_items")
export class InboundItemEntity extends PrimaryBaseEntity {
  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  inboundId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  productId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  uomId: string;

  @ApiProperty({ example: 100 })
  @Column({ type: "int" })
  plannedQuantity: number;

  @ApiProperty({ example: 0 })
  @Column({ type: "int", default: 0 })
  receivedQuantity: number;

  @ApiPropertyOptional()
  @Column({ type: "varchar", length: 100, nullable: true })
  batchNumber?: string | null;

  @ApiPropertyOptional({ example: "2027-01-31" })
  @Column({ type: "date", nullable: true })
  expiryDate?: string | null;

  @ApiPropertyOptional()
  @Column({ type: "text", nullable: true })
  discrepancyNote?: string | null;

  @ManyToOne(() => InboundEntity, (inbound) => inbound.items, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "inboundId" })
  inbound: InboundEntity;

  @ManyToOne(() => ProductEntity)
  @JoinColumn({ name: "productId" })
  product: ProductEntity;

  @ManyToOne(() => UomEntity)
  @JoinColumn({ name: "uomId" })
  uom: UomEntity;
}
