import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  Column,
  Entity,
  JoinTable,
  ManyToMany,
  OneToMany,
} from "typeorm";
import { NSMember } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { RoleEntity } from "../role/role.entity";
import { WarehouseMemberEntity } from "../warehouse-member/warehouse-member.entity";

@Entity("member")
export class MemberEntity extends PrimaryBaseEntity {
  @ApiProperty({ example: "user@example.com" })
  @Column({ nullable: true, unique: true, type: "varchar", length: 255 })
  username: string;

  @ApiPropertyOptional()
  @Column({ nullable: true, type: "varchar", length: 255 })
  password?: string;

  @ApiPropertyOptional()
  @Column({ nullable: true, type: "varchar", length: 255 })
  fullName?: string;

  @ApiPropertyOptional()
  @Column({ nullable: true, type: "varchar", length: 255 })
  avatar?: string;

  @ApiPropertyOptional()
  @Column({ nullable: true, type: "varchar", length: 255 })
  type?: NSMember.EType;

  @ApiProperty()
  @Column({ type: "varchar", default: NSMember.EStatus.ACTIVE })
  status: NSMember.EStatus;

  @ManyToMany(() => RoleEntity, (role) => role.members)
  @JoinTable({
    name: "member_roles",
    joinColumn: { name: "memberId", referencedColumnName: "id" },
    inverseJoinColumn: { name: "roleId", referencedColumnName: "id" },
  })
  roles: RoleEntity[];

  @OneToMany(() => WarehouseMemberEntity, (wm) => wm.member)
  warehouseMembers: WarehouseMemberEntity[];
}
