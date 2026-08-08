import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { NSOutbound } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { OutboundEntity } from "~/domains/primary/outbound/outbound.entity";

@Entity("packs")
export class PackEntity extends PrimaryBaseEntity {
  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  outboundId: string;

  @ApiProperty({ enum: NSOutbound.EPackStatus })
  @Column({ type: "varchar", default: NSOutbound.EPackStatus.PENDING })
  status: NSOutbound.EPackStatus;

  @ApiPropertyOptional({ example: 1 })
  @Column({ type: "int", default: 1 })
  packageCount: number;

  @ApiPropertyOptional()
  @Column({ type: "timestamptz", nullable: true })
  packedAt?: Date | null;

  @ManyToOne(() => OutboundEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "outboundId" })
  outbound: OutboundEntity;
}
