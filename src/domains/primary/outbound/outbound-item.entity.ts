import { ApiProperty } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { ProductEntity } from "~/domains/primary/product/product.entity";
import { UomEntity } from "~/domains/primary/uom/uom.entity";
import { OutboundEntity } from "./outbound.entity";

@Entity("outbound_items")
export class OutboundItemEntity extends PrimaryBaseEntity {
  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  outboundId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  productId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  uomId: string;

  @ApiProperty({ example: 10 })
  @Column({ type: "int" })
  requestedQuantity: number;

  @ApiProperty({ example: 0 })
  @Column({ type: "int", default: 0 })
  allocatedQuantity: number;

  @ApiProperty({ example: 0 })
  @Column({ type: "int", default: 0 })
  pickedQuantity: number;

  @ApiProperty({ example: 0 })
  @Column({ type: "int", default: 0 })
  shippedQuantity: number;

  @ApiProperty({
    example: 0,
    description: "Qty accepted as unfilled after short-pick BACKORDER (M15)",
  })
  @Column({ type: "int", default: 0 })
  backorderQuantity: number;

  @ManyToOne(() => OutboundEntity, (outbound) => outbound.items, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "outboundId" })
  outbound: OutboundEntity;

  @ManyToOne(() => ProductEntity)
  @JoinColumn({ name: "productId" })
  product: ProductEntity;

  @ManyToOne(() => UomEntity)
  @JoinColumn({ name: "uomId" })
  uom: UomEntity;
}
