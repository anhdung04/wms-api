import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Unique } from "typeorm";
import { NSNumbering } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";

@Entity("numbering_configs")
@Unique(["tenantId", "entityType"])
export class NumberingConfigEntity extends PrimaryBaseEntity {
  @ApiProperty({ enum: NSNumbering.EEntityType })
  @Column({ type: "varchar", length: 50 })
  entityType: NSNumbering.EEntityType;

  @ApiProperty({ example: "Inbound ASN" })
  @Column({ type: "varchar", length: 100 })
  name: string;

  @ApiProperty({ example: "INB-" })
  @Column({ type: "varchar", length: 30 })
  prefix: string;

  @ApiProperty({ example: 4, description: "Zero-pad width for sequence" })
  @Column({ type: "int", default: 4 })
  padLength: number;

  @ApiProperty({ default: 0 })
  @Column({ type: "int", default: 0 })
  currentValue: number;

  @ApiProperty({ default: true })
  @Column({ type: "boolean", default: true })
  isActive: boolean;

  @ApiPropertyOptional()
  @Column({ type: "uuid", nullable: true })
  warehouseId?: string | null;
}
