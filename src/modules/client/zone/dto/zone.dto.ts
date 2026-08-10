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

export class CreateZoneDto {
  @ApiProperty()
  @IsString()
  @Length(1, 255)
  name: string;

  @ApiProperty()
  @IsString()
  @Length(1, 50)
  code: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiProperty()
  @IsUUID("4")
  warehouseId: string;

  @ApiPropertyOptional({ enum: NSWarehouse.EStatus })
  @IsEnum(NSWarehouse.EStatus)
  @IsOptional()
  status?: NSWarehouse.EStatus;
}

export class UpdateZoneDto extends PartialType(CreateZoneDto) {}

export class ListZoneDto extends PageRequest {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  warehouseId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: NSWarehouse.EStatus })
  @IsOptional()
  @IsEnum(NSWarehouse.EStatus)
  status?: NSWarehouse.EStatus;
}
