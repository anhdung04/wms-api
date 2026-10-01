import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany } from "typeorm";
import { NSCatalog } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { ProductEntity } from "~/domains/primary/product/product.entity";

@Entity("categories")
export class CategoryEntity extends PrimaryBaseEntity {
  @ApiProperty({ example: "Thời trang nam" })
  @Column({ type: "varchar", length: 255 })
  name: string;

  @ApiProperty({ example: "CAT-FASHION-M" })
  @Column({ type: "varchar", length: 50 })
  @Index()
  code: string;

  @ApiProperty({ enum: NSCatalog.EStatus })
  @Column({ type: "varchar", default: NSCatalog.EStatus.ACTIVE })
  status: NSCatalog.EStatus;

  @ApiPropertyOptional()
  @Column({ type: "uuid", nullable: true })
  parentId?: string | null;

  @ManyToOne(() => CategoryEntity, (category) => category.children, {
    nullable: true,
  })
  @JoinColumn({ name: "parentId" })
  parent?: CategoryEntity | null;

  @OneToMany(() => CategoryEntity, (category) => category.parent)
  children: CategoryEntity[];

  @OneToMany(() => ProductEntity, (product) => product.category)
  products: ProductEntity[];
}
