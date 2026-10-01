import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
} from "class-validator";
import { NSCatalog } from "~/common/enums";
import { PageRequest } from "~/@systems/utils/page.utils";

export class CreateProductDto {
  @ApiProperty({ example: "SKU-001" })
  @IsString()
  @Length(1, 50)
  sku: string;

  @ApiProperty({ example: "Áo thun cotton" })
  @IsString()
  @Length(1, 255)
  name: string;

  @ApiProperty({ description: "Base unit of measure" })
  @IsUUID("4")
  baseUomId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  categoryId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  barcode?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  lotManagement?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  expiryManagement?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  serialTracking?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  storageCondition?: string;

  @ApiPropertyOptional({ enum: NSCatalog.EStatus })
  @IsEnum(NSCatalog.EStatus)
  @IsOptional()
  status?: NSCatalog.EStatus;
}

export class UpdateProductDto extends PartialType(CreateProductDto) {}

export class ListProductDto extends PageRequest {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: NSCatalog.EStatus })
  @IsOptional()
  @IsEnum(NSCatalog.EStatus)
  status?: NSCatalog.EStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  categoryId?: string;
}
