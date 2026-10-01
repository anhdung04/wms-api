import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { NSInbound } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { InboundEntity } from "~/domains/primary/inbound/inbound.entity";
import { InboundItemEntity } from "~/domains/primary/inbound/inbound-item.entity";
import { LpnEntity } from "~/domains/primary/lpn/lpn.entity";
import { LocationEntity } from "~/domains/primary/location/location.entity";

@Entity("putaway_tasks")
export class PutawayTaskEntity extends PrimaryBaseEntity {
  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  inboundId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  inboundItemId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  lpnId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  fromLocationId: string;

  @ApiPropertyOptional()
  @Column({ type: "uuid", nullable: true })
  toLocationId?: string | null;

  @ApiProperty({ example: 10 })
  @Column({ type: "int" })
  quantity: number;

  @ApiProperty({ enum: NSInbound.EPutawayTaskStatus })
  @Column({
    type: "varchar",
    default: NSInbound.EPutawayTaskStatus.PENDING,
  })
  status: NSInbound.EPutawayTaskStatus;

  @ApiProperty({ enum: NSInbound.EQcStatus })
  @Column({
    type: "varchar",
    default: NSInbound.EQcStatus.PENDING,
  })
  qcStatus: NSInbound.EQcStatus;

  @ApiPropertyOptional()
  @Column({ type: "text", nullable: true })
  qcNote?: string | null;

  @ManyToOne(() => InboundEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "inboundId" })
  inbound: InboundEntity;

  @ManyToOne(() => InboundItemEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "inboundItemId" })
  inboundItem: InboundItemEntity;

  @ManyToOne(() => LpnEntity)
  @JoinColumn({ name: "lpnId" })
  lpn: LpnEntity;

  @ManyToOne(() => LocationEntity)
  @JoinColumn({ name: "fromLocationId" })
  fromLocation: LocationEntity;

  @ManyToOne(() => LocationEntity, { nullable: true })
  @JoinColumn({ name: "toLocationId" })
  toLocation?: LocationEntity | null;
}
