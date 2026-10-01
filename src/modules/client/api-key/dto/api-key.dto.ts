import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from "class-validator";
import { PageRequest } from "~/@systems/utils/page.utils";
import { NSApiKey } from "~/common/enums";

export class ListApiKeyDto extends PageRequest {}

export class CreateApiKeyDto {
  @ApiProperty({ example: "Partner ERP" })
  @IsString()
  @MaxLength(100)
  name: string;

  @ApiProperty({ enum: NSApiKey.EScope, isArray: true })
  @IsArray()
  @ArrayMinSize(1)
  @IsEnum(NSApiKey.EScope, { each: true })
  scopes: NSApiKey.EScope[];

  @ApiPropertyOptional({ example: "2027-01-01T00:00:00.000Z" })
  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  @ApiPropertyOptional({
    type: [String],
    description: "Restrict partner API to these warehouses; omit for all",
  })
  @IsOptional()
  @IsArray()
  @IsUUID("4", { each: true })
  warehouseIds?: string[];
}

export class UpdateApiKeyDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ enum: NSApiKey.EScope, isArray: true })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsEnum(NSApiKey.EScope, { each: true })
  scopes?: NSApiKey.EScope[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID("4", { each: true })
  warehouseIds?: string[];
}
