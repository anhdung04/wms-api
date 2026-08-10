import { ApiProperty } from "@nestjs/swagger";
import {
  Column,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
} from "typeorm";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { MemberEntity } from "../member/member.entity";
import { WarehouseEntity } from "../warehouse/warehouse.entity";

@Entity("warehouse_member")
export class WarehouseMemberEntity extends PrimaryBaseEntity {
  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  warehouseId: string;

  @ApiProperty()
  @Column({ type: "uuid" })
  @Index()
  memberId: string;

  @ApiProperty({ nullable: true })
  @DeleteDateColumn({ type: "timestamptz", nullable: true })
  deletedAt: Date | null;

  @ManyToOne(() => MemberEntity, (member) => member.warehouseMembers)
  @JoinColumn({ name: "memberId" })
  member: MemberEntity;

  @ManyToOne(() => WarehouseEntity, (wh) => wh.warehouseMembers)
  @JoinColumn({ name: "warehouseId" })
  warehouse: WarehouseEntity;
}
