import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import { NSCatalog } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { ProductEntity } from "~/domains/primary/product/product.entity";
import { UomEntity } from "~/domains/primary/uom/uom.entity";

@Entity("product_packaging")
export class ProductPackagingEntity extends PrimaryBaseEntity {
  @ApiProperty()
  @Column({ type: "uuid" })
  productId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  uomId: string;

  @ApiProperty({ example: 12, description: "Số đơn vị base UOM trong 1 packing" })
  @Column({ type: "integer" })
  unitsInBaseUom: number;

  @ApiPropertyOptional({ example: "9876543210987" })
  @Column({ type: "varchar", length: 255, nullable: true })
  barcode?: string;

  @ApiProperty({ enum: NSCatalog.EStatus })
  @Column({ type: "varchar", default: NSCatalog.EStatus.ACTIVE })
  status: NSCatalog.EStatus;

  @ManyToOne(() => ProductEntity, (product) => product.packaging)
  @JoinColumn({ name: "productId" })
  product: ProductEntity;

  @ManyToOne(() => UomEntity)
  @JoinColumn({ name: "uomId" })
  uom: UomEntity;
}
