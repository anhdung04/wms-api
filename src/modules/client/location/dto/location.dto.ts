import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Length, Min } from "class-validator";
import { NSLocation } from "~/common/enums";
import { PageRequest } from "~/@systems/utils/page.utils";

export class CreateLocationDto {
  @ApiProperty()
  @IsString()
  @Length(1, 50)
  code: string;

  @ApiProperty()
  @IsString()
  @Length(1, 255)
  name: string;

  @ApiProperty()
  @IsUUID("4")
  levelId: string;

  @ApiPropertyOptional({ enum: NSLocation.ELocationType })
  @IsEnum(NSLocation.ELocationType)
  @IsOptional()
  locationType?: NSLocation.ELocationType;

  @ApiPropertyOptional({ enum: NSLocation.EStatus })
  @IsEnum(NSLocation.EStatus)
  @IsOptional()
  status?: NSLocation.EStatus;

  @ApiPropertyOptional({ description: "Max pallets; omit for unlimited" })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxPallets?: number;
}

export class UpdateLocationDto extends PartialType(CreateLocationDto) {}

export class ListLocationDto extends PageRequest {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  warehouseId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  levelId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: NSLocation.EStatus })
  @IsOptional()
  @IsEnum(NSLocation.EStatus)
  status?: NSLocation.EStatus;

  @ApiPropertyOptional({ enum: NSLocation.ELocationType })
  @IsOptional()
  @IsEnum(NSLocation.ELocationType)
  locationType?: NSLocation.ELocationType;
}
