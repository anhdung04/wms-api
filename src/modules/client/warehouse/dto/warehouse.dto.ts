import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
} from "class-validator";
import { NSWarehouse } from "~/common/enums";
import { PageRequest } from "~/@systems/utils/page.utils";

export class CreateWarehouseDto {
  @ApiProperty({ example: "Kho trung tâm" })
  @IsString()
  @Length(1, 255)
  name: string;

  @ApiProperty({ example: "WH-HN-01" })
  @IsString()
  @Length(1, 50)
  code: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @MaxLength(1000)
  locationAddress?: string;

  @ApiPropertyOptional({ enum: NSWarehouse.EStatus })
  @IsEnum(NSWarehouse.EStatus)
  @IsOptional()
  status?: NSWarehouse.EStatus;
}

export class UpdateWarehouseDto extends PartialType(CreateWarehouseDto) {}

export class ListWarehouseDto extends PageRequest {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: NSWarehouse.EStatus })
  @IsOptional()
  @IsEnum(NSWarehouse.EStatus)
  status?: NSWarehouse.EStatus;
}

export class AssignWarehouseMemberDto {
  @ApiProperty()
  @IsUUID("4")
  memberId: string;
}
