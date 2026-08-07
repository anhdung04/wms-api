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
import { NSInbound } from "~/common/enums";

export class ListInboundDto extends PageRequest {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  warehouseId?: string;

  @ApiPropertyOptional({ enum: NSInbound.EInboundStatus })
  @IsOptional()
  @IsEnum(NSInbound.EInboundStatus)
  status?: NSInbound.EInboundStatus;
}

export class CreateInboundItemDto {
  @ApiProperty()
  @IsUUID("4")
  productId: string;

  @ApiProperty()
  @IsUUID("4")
  uomId: string;

  @ApiProperty({ example: 100 })
  @IsInt()
  @Min(1)
  plannedQuantity: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  batchNumber?: string;

  @ApiPropertyOptional({ example: "2027-01-31" })
  @IsOptional()
  @IsDateString()
  expiryDate?: string;
}

export class CreateInboundDto {
  @ApiProperty({ example: "ASN-2026-0001" })
  @IsString()
  @MaxLength(50)
  referenceNumber: string;

  @ApiProperty()
  @IsUUID("4")
  warehouseId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  supplierId?: string;

  @ApiPropertyOptional({ example: "2026-08-10" })
  @IsOptional()
  @IsDateString()
  plannedArrivalDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;

  @ApiProperty({ type: [CreateInboundItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateInboundItemDto)
  items: CreateInboundItemDto[];
}

export class ReceiveInboundLineDto {
  @ApiProperty()
  @IsUUID("4")
  inboundItemId: string;

  @ApiProperty({ example: 10 })
  @IsInt()
  @Min(1)
  quantity: number;

  @ApiPropertyOptional({ description: "Omit to auto-generate LPN number" })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  lpnNumber?: string;

  @ApiPropertyOptional({
    description: "STAGING location; omit to use first STAGING in warehouse",
  })
  @IsOptional()
  @IsUUID("4")
  stagingLocationId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  batchNumber?: string;

  @ApiPropertyOptional({ example: "2027-01-31" })
  @IsOptional()
  @IsDateString()
  expiryDate?: string;
}

export class ConfirmPutawayDto {
  @ApiProperty()
  @IsUUID("4")
  lpnId: string;

  @ApiProperty({ description: "Target STORAGE location" })
  @IsUUID("4")
  toLocationId: string;
}
