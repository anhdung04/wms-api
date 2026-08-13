import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { NSOutbound } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { InventoryAllocationEntity } from "~/domains/primary/inventory-allocation/inventory-allocation.entity";
import { LocationEntity } from "~/domains/primary/location/location.entity";
import { MemberEntity } from "~/domains/primary/member/member.entity";
import { OutboundEntity } from "~/domains/primary/outbound/outbound.entity";
import { WaveEntity } from "~/domains/primary/wave/wave.entity";

@Entity("pick_tasks")
export class PickTaskEntity extends PrimaryBaseEntity {
  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  outboundId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  allocationId: string;

  @ApiPropertyOptional({ description: "Wave that released this task (M16)" })
  @Column({ type: "uuid", nullable: true })
  @Index()
  waveId?: string | null;

  @ApiPropertyOptional({ description: "Assigned picker member (M16)" })
  @Column({ type: "uuid", nullable: true })
  @Index()
  assigneeMemberId?: string | null;

  @ApiProperty()
  @Column({ type: "uuid" })
  fromLocationId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  toLocationId: string;

  @ApiProperty({ example: 5 })
  @Column({ type: "int" })
  quantity: number;

  @ApiProperty({ enum: NSOutbound.EPickTaskStatus })
  @Column({
    type: "varchar",
    default: NSOutbound.EPickTaskStatus.PENDING,
  })
  status: NSOutbound.EPickTaskStatus;

  @ManyToOne(() => OutboundEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "outboundId" })
  outbound: OutboundEntity;

  @ManyToOne(() => InventoryAllocationEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "allocationId" })
  allocation: InventoryAllocationEntity;

  @ManyToOne(() => WaveEntity, { nullable: true, onDelete: "SET NULL" })
  @JoinColumn({ name: "waveId" })
  wave?: WaveEntity | null;

  @ManyToOne(() => MemberEntity, { nullable: true, onDelete: "SET NULL" })
  @JoinColumn({ name: "assigneeMemberId" })
  assignee?: MemberEntity | null;

  @ManyToOne(() => LocationEntity)
  @JoinColumn({ name: "fromLocationId" })
  fromLocation: LocationEntity;

  @ManyToOne(() => LocationEntity)
  @JoinColumn({ name: "toLocationId" })
  toLocation: LocationEntity;
}
