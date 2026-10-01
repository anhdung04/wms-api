import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import { PageRequest } from "~/@systems/utils/page.utils";
import { NSNumbering } from "~/common/enums";

export class ListNumberingConfigDto extends PageRequest {
  @ApiPropertyOptional({ enum: NSNumbering.EEntityType })
  @IsOptional()
  @IsEnum(NSNumbering.EEntityType)
  entityType?: NSNumbering.EEntityType;
}

export class CreateNumberingConfigDto {
  @ApiProperty({ enum: NSNumbering.EEntityType })
  @IsEnum(NSNumbering.EEntityType)
  entityType: NSNumbering.EEntityType;

  @ApiProperty({ example: "Inbound ASN" })
  @IsString()
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: "INB-" })
  @IsString()
  @MaxLength(30)
  prefix: string;

  @ApiPropertyOptional({ example: 4, default: 4 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  padLength?: number;

  @ApiPropertyOptional({ example: 0, default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  currentValue?: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({
    description: "Optional warehouse scope; null = tenant-wide",
  })
  @IsOptional()
  @IsUUID("4")
  warehouseId?: string;
}

export class UpdateNumberingConfigDto extends PartialType(
  CreateNumberingConfigDto,
) {}
