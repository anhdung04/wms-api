import { ApiProperty } from "@nestjs/swagger";
import { Column, Entity, Index } from "typeorm";
import { NSCatalog } from "~/common/enums";
import { PrimaryBaseEntity } from "~/domains/primary/primary-base.entity";

@Entity("units_of_measure")
export class UomEntity extends PrimaryBaseEntity {
  @ApiProperty({ example: "Cái" })
  @Column({ type: "varchar", length: 50 })
  name: string;

  @ApiProperty({ example: "EA" })
  @Column({ type: "varchar", length: 10 })
  @Index()
  abbreviation: string;

  @ApiProperty({ enum: NSCatalog.EStatus })
  @Column({ type: "varchar", default: NSCatalog.EStatus.ACTIVE })
  status: NSCatalog.EStatus;
}
