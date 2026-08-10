import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import { IsEnum, IsOptional, IsString, IsUUID, Length } from "class-validator";
import { NSWarehouse } from "~/common/enums";
import { PageRequest } from "~/@systems/utils/page.utils";

export class CreateAisleDto {
  @ApiProperty()
  @IsString()
  @Length(1, 255)
  name: string;

  @ApiProperty()
  @IsString()
  @Length(1, 50)
  code: string;

  @ApiProperty()
  @IsUUID("4")
  zoneId: string;

  @ApiPropertyOptional({ enum: NSWarehouse.EStatus })
  @IsEnum(NSWarehouse.EStatus)
  @IsOptional()
  status?: NSWarehouse.EStatus;
}

export class UpdateAisleDto extends PartialType(CreateAisleDto) {}

export class ListAisleDto extends PageRequest {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  zoneId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: NSWarehouse.EStatus })
  @IsOptional()
  @IsEnum(NSWarehouse.EStatus)
  status?: NSWarehouse.EStatus;
}
