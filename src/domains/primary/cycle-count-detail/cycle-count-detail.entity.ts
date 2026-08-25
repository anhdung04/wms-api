import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { NSCycleCount } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { CycleCountSessionEntity } from "../cycle-count-session/cycle-count-session.entity";
import { LocationEntity } from "../location/location.entity";
import { ProductEntity } from "../product/product.entity";

@Entity("cycle_count_details")
export class CycleCountDetailEntity extends PrimaryBaseEntity {
  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  sessionId: string;

  @ApiPropertyOptional({
    description: "Inventory grain locked at count time (preferred adjust target)",
  })
  @Column({ type: "uuid", nullable: true })
  @Index()
  inventoryId?: string | null;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  locationId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  productId: string;

  @ApiPropertyOptional()
  @Column({ type: "uuid", nullable: true })
  lpnId?: string | null;

  @ApiPropertyOptional()
  @Column({ type: "varchar", length: 100, nullable: true })
  batchNumber?: string | null;

  @ApiPropertyOptional()
  @Column({ type: "date", nullable: true })
  expiryDate?: string | null;

  @ApiProperty()
  @Column({ type: "integer", default: 0 })
  systemQuantity: number;

  @ApiProperty()
  @Column({ type: "integer", default: 0 })
  countedQuantity: number;

  @ApiPropertyOptional()
  @Column({ type: "integer", nullable: true })
  varianceQuantity?: number | null;

  @ApiProperty({ enum: NSCycleCount.EDetailStatus })
  @Column({
    type: "varchar",
    default: NSCycleCount.EDetailStatus.PENDING,
  })
  status: NSCycleCount.EDetailStatus;

  @ApiPropertyOptional()
  @Column({ type: "timestamptz", nullable: true })
  countedAt?: Date | null;

  @ApiPropertyOptional()
  @Column({ type: "text", nullable: true })
  notes?: string | null;

  @ManyToOne(() => CycleCountSessionEntity, (s) => s.details)
  @JoinColumn({ name: "sessionId" })
  session: CycleCountSessionEntity;

  @ManyToOne(() => LocationEntity)
  @JoinColumn({ name: "locationId" })
  location: LocationEntity;

  @ManyToOne(() => ProductEntity)
  @JoinColumn({ name: "productId" })
  product: ProductEntity;
}
