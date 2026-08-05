import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany } from "typeorm";
import { NSCatalog } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { CategoryEntity } from "~/domains/primary/category/category.entity";
import { ProductPackagingEntity } from "~/domains/primary/product-packaging/product-packaging.entity";
import { UomEntity } from "~/domains/primary/uom/uom.entity";

@Entity("products")
export class ProductEntity extends PrimaryBaseEntity {
  @ApiProperty({ example: "SKU-001" })
  @Column({ type: "varchar", length: 50 })
  @Index()
  sku: string;

  @ApiProperty({ example: "Áo thun cotton" })
  @Column({ type: "varchar", length: 255 })
  name: string;

  @ApiProperty({ enum: NSCatalog.EStatus })
  @Column({ type: "varchar", default: NSCatalog.EStatus.ACTIVE })
  status: NSCatalog.EStatus;

  @ApiPropertyOptional()
  @Column({ type: "text", nullable: true })
  description?: string;

  @ApiPropertyOptional({ example: "1234567890123" })
  @Column({ type: "varchar", length: 255, nullable: true })
  barcode?: string;

  @ApiProperty({ default: false })
  @Column({ type: "boolean", default: false })
  lotManagement: boolean;

  @ApiProperty({ default: false })
  @Column({ type: "boolean", default: false })
  expiryManagement: boolean;

  @ApiProperty({ default: false })
  @Column({ type: "boolean", default: false })
  serialTracking: boolean;

  @ApiPropertyOptional()
  @Column({ type: "varchar", length: 100, nullable: true })
  storageCondition?: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  baseUomId: string;

  @ApiPropertyOptional()
  @Column({ type: "uuid", nullable: true })
  categoryId?: string | null;

  @ManyToOne(() => UomEntity)
  @JoinColumn({ name: "baseUomId" })
  baseUom: UomEntity;

  @ManyToOne(() => CategoryEntity, (category) => category.products, {
    nullable: true,
  })
  @JoinColumn({ name: "categoryId" })
  category?: CategoryEntity | null;

  @OneToMany(() => ProductPackagingEntity, (packaging) => packaging.product)
  packaging: ProductPackagingEntity[];
}
