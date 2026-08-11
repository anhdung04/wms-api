import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";
import { PageRequest } from "~/@systems/utils/page.utils";
import { NSOutbound } from "~/common/enums";

export class ListOutboundDto extends PageRequest {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  warehouseId?: string;

  @ApiPropertyOptional({ enum: NSOutbound.EOutboundStatus })
  @IsOptional()
  @IsEnum(NSOutbound.EOutboundStatus)
  status?: NSOutbound.EOutboundStatus;
}

export class CreateOutboundItemDto {
  @ApiProperty()
  @IsUUID("4")
  productId: string;

  @ApiProperty()
  @IsUUID("4")
  uomId: string;

  @ApiProperty({ example: 10 })
  @IsInt()
  @Min(1)
  requestedQuantity: number;
}

export class CreateOutboundDto {
  @ApiPropertyOptional({
    example: "SO-2026-0001",
    description: "Omit to auto-generate from numbering config",
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  referenceNumber?: string;

  @ApiProperty()
  @IsUUID("4")
  warehouseId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  customerId?: string;

  @ApiPropertyOptional({ example: "2026-08-15" })
  @IsOptional()
  @IsDateString()
  requestedShipDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;

  @ApiProperty({ type: [CreateOutboundItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateOutboundItemDto)
  items: CreateOutboundItemDto[];
}

export class ConfirmPickDto {
  @ApiPropertyOptional({
    description: "Omit to pick all pending allocations",
  })
  @IsOptional()
  @IsUUID("4")
  allocationId?: string;

  @ApiPropertyOptional({
    description: "STAGING location; omit to use first STAGING in warehouse",
  })
  @IsOptional()
  @IsUUID("4")
  stagingLocationId?: string;
}

export class PackOutboundDto {
  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  packageCount?: number;
}
