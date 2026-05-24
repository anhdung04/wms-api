import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  Column,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
  Index,
} from "typeorm";
import { NSMember } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";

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
}
