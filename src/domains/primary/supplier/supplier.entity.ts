import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Column, Entity, Index } from "typeorm";
import { NSCatalog } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";

@Entity("suppliers")
export class SupplierEntity extends PrimaryBaseEntity {
  @ApiProperty({ example: "Công ty ABC" })
  @Column({ type: "varchar", length: 255 })
  name: string;

  @ApiProperty({ example: "SUP-001" })
  @Column({ type: "varchar", length: 50 })
  @Index()
  code: string;

  @ApiProperty({ enum: NSCatalog.EStatus })
  @Column({ type: "varchar", default: NSCatalog.EStatus.ACTIVE })
  status: NSCatalog.EStatus;

  @ApiPropertyOptional()
  @Column({ type: "text", nullable: true })
  contactInfo?: string;

  @ApiPropertyOptional({ type: [String], description: "Danh sách tệp tài liệu / hợp đồng đính kèm" })
  @Column({ type: "jsonb", nullable: true, default: () => "'[]'" })
  documents?: string[];
}

