import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";
import { PageRequest } from "~/@systems/utils/page.utils";

export class PartnerCreateInboundItemDto {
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

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  expiryDate?: string;
}

export class PartnerCreateInboundDto {
  @ApiProperty({ example: "ASN-PARTNER-001" })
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

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  plannedArrivalDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;

  @ApiProperty({ type: [PartnerCreateInboundItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PartnerCreateInboundItemDto)
  items: PartnerCreateInboundItemDto[];
}

export class PartnerCreateOutboundItemDto {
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

export class PartnerCreateOutboundDto {
  @ApiProperty({ example: "SO-PARTNER-001" })
  @IsString()
  @MaxLength(50)
  referenceNumber: string;

  @ApiProperty()
  @IsUUID("4")
  warehouseId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  customerId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  requestedShipDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;

  @ApiProperty({ type: [PartnerCreateOutboundItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PartnerCreateOutboundItemDto)
  items: PartnerCreateOutboundItemDto[];
}

export class PartnerInventoryQueryDto extends PageRequest {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  warehouseId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  productId?: string;
}
