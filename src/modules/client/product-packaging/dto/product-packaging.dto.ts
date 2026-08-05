import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from "class-validator";
import { NSCatalog } from "~/common/enums";
import { PageRequest } from "~/@systems/utils/page.utils";

export class CreateProductPackagingDto {
  @ApiProperty()
  @IsUUID("4")
  productId: string;

  @ApiProperty()
  @IsUUID("4")
  uomId: string;

  @ApiProperty({ example: 12 })
  @IsInt()
  @Min(1)
  unitsInBaseUom: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  barcode?: string;

  @ApiPropertyOptional({ enum: NSCatalog.EStatus })
  @IsEnum(NSCatalog.EStatus)
  @IsOptional()
  status?: NSCatalog.EStatus;
}

export class UpdateProductPackagingDto extends PartialType(
  CreateProductPackagingDto,
) {}

export class ListProductPackagingDto extends PageRequest {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  productId?: string;

  @ApiPropertyOptional({ enum: NSCatalog.EStatus })
  @IsOptional()
  @IsEnum(NSCatalog.EStatus)
  status?: NSCatalog.EStatus;
}
