import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, ManyToMany } from "typeorm";
import { NSRole } from "~/common/enums";
import { PermissionCode } from "~/common/enums/permission.config";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";
import { MemberEntity } from "../member/member.entity";

@Entity("roles")
export class RoleEntity extends PrimaryBaseEntity {
  @ApiProperty({ example: "Admin" })
  @Column({ type: "varchar", length: 255 })
  name: string;

  @ApiPropertyOptional({ example: "Quản trị viên hệ thống" })
  @Column({ type: "varchar", length: 500, nullable: true })
  description?: string;

  @ApiProperty({ example: NSRole.EStatus.ACTIVE, enum: NSRole.EStatus })
  @Column({
    type: "varchar",
    default: NSRole.EStatus.ACTIVE,
  })
  status: NSRole.EStatus;

  @ApiProperty({ type: "string", isArray: true })
  @Column({ type: "jsonb", nullable: false, default: () => "'[]'" })
  permissionCodes: PermissionCode[];

  @ManyToMany(() => MemberEntity, (member) => member.roles)
  members: MemberEntity[];
}
