import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateIf,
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
  @ApiPropertyOptional({
    example: "ASN-2026-0001",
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

  @ApiPropertyOptional({
    description:
      "Required when receive would exceed planned quantity (within tolerance)",
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  discrepancyNote?: string;
}

export class ConfirmPutawayDto {
  @ApiProperty()
  @IsUUID("4")
  lpnId: string;

  @ApiProperty({ description: "Target STORAGE location" })
  @IsUUID("4")
  toLocationId: string;
}

export class QcInboundLineDto {
  @ApiProperty({ enum: NSInbound.EQcResult })
  @IsEnum(NSInbound.EQcResult)
  result: NSInbound.EQcResult;

  @ApiProperty({ example: 5 })
  @IsInt()
  @Min(1)
  quantity: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}

export class QcInboundDto {
  @ApiProperty()
  @IsUUID("4")
  lpnId: string;

  @ApiPropertyOptional({
    enum: NSInbound.EQcResult,
    description: "Legacy single-result QC for full LPN qty; omit when using lines",
  })
  @ValidateIf((dto: QcInboundDto) => !dto.lines?.length)
  @IsEnum(NSInbound.EQcResult)
  result?: NSInbound.EQcResult;

  @ApiPropertyOptional({
    type: [QcInboundLineDto],
    description: "Partial QC: line quantities must sum to pending putaway task qty",
  })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => QcInboundLineDto)
  lines?: QcInboundLineDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}

export class SuggestPutawayDto {
  @ApiProperty({ description: "LPN awaiting putaway" })
  @IsUUID("4")
  lpnId: string;
}

export class UpdateInboundItemDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  id?: string;

  @ApiPropertyOptional({ description: "Soft-delete an existing line (PLANNED only)" })
  @IsOptional()
  @IsBoolean()
  isDeleted?: boolean;

  @ApiPropertyOptional()
  @ValidateIf((item: UpdateInboundItemDto) => !item.isDeleted)
  @IsUUID("4")
  productId?: string;

  @ApiPropertyOptional()
  @ValidateIf((item: UpdateInboundItemDto) => !item.isDeleted)
  @IsUUID("4")
  uomId?: string;

  @ApiPropertyOptional({ example: 100 })
  @ValidateIf((item: UpdateInboundItemDto) => !item.isDeleted)
  @IsInt()
  @Min(1)
  plannedQuantity?: number;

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

export class UpdateInboundDto extends PartialType(OmitType(CreateInboundDto, ["items"] as const)) {
  @ApiProperty({ type: [UpdateInboundItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => UpdateInboundItemDto)
  items: UpdateInboundItemDto[];
}
