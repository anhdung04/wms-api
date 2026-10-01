import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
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

export class AllocateOutboundDto {
  @ApiPropertyOptional({
    enum: NSOutbound.EAllocationLogic,
    default: NSOutbound.EAllocationLogic.FIFO,
  })
  @IsOptional()
  @IsEnum(NSOutbound.EAllocationLogic)
  strategy?: NSOutbound.EAllocationLogic;

  @ApiPropertyOptional({
    description:
      "When true, allocate available qty even if short of requested (short-allocate)",
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  allowPartial?: boolean;
}

export class ConfirmPickDto {
  @ApiPropertyOptional({
    description: "Omit to pick all pending allocations",
  })
  @IsOptional()
  @IsUUID("4")
  allocationId?: string;

  @ApiPropertyOptional({
    description:
      "Pick qty for a single allocation; omit = full. Less than allocated = short-pick",
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  quantity?: number;

  @ApiPropertyOptional({
    enum: NSOutbound.EShortPickAction,
    default: NSOutbound.EShortPickAction.REALLOCATE,
    description:
      "On short-pick: REALLOCATE tries to soft-reserve elsewhere; BACKORDER records unfilled qty",
  })
  @IsOptional()
  @IsEnum(NSOutbound.EShortPickAction)
  onShort?: NSOutbound.EShortPickAction;

  @ApiPropertyOptional({
    description: "STAGING location; omit to use first STAGING in warehouse",
  })
  @IsOptional()
  @IsUUID("4")
  stagingLocationId?: string;
}

export class PackOutboundItemDto {
  @ApiProperty()
  @IsUUID("4")
  outboundItemId: string;

  @ApiProperty({ example: 5 })
  @IsInt()
  @Min(1)
  quantity: number;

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

export class PackOutboundDto {
  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  packageCount?: number;

  @ApiPropertyOptional({
    type: [PackOutboundItemDto],
    description:
      "Omit to auto-pack remaining unpicked-to-container qty. Per call, totals must not exceed remaining picked qty; supports multiple containers per outbound",
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PackOutboundItemDto)
  items?: PackOutboundItemDto[];
}

export class ShipOutboundDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  carrierId?: string;

  @ApiPropertyOptional({ example: "VN123456789" })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  trackingNumber?: string;

  @ApiPropertyOptional({
    type: [String],
    description:
      "Ship only these ACTIVE containers; omit to ship all containers for the outbound",
  })
  @IsOptional()
  @IsArray()
  @IsUUID("4", { each: true })
  containerIds?: string[];
}

export class ReverseShipContainerDto {
  @ApiPropertyOptional({ description: "STAGING location for restored stock" })
  @IsOptional()
  @IsUUID("4")
  returnLocationId?: string;

  @ApiPropertyOptional({ example: "Carrier rejected at dock" })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
