import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString, IsUUID, MaxLength } from "class-validator";

export class CreateHandoverSessionDto {
  @ApiProperty()
  @IsUUID("4")
  warehouseId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  carrierId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}

export class AddHandoverDetailDto {
  @ApiProperty()
  @IsUUID("4")
  shipmentId: string;

  @ApiPropertyOptional({ example: "AWB-001" })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  awbNumber?: string;
}

/** Scan ship-container barcode → ship if ACTIVE, then attach to session (M17). */
export class ScanHandoverContainerDto {
  @ApiProperty({ example: "CNT-SO1-ABC", description: "Container barcode" })
  @IsString()
  @MaxLength(50)
  barcode: string;

  @ApiPropertyOptional({ example: "AWB-001" })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  awbNumber?: string;
}

export class RejectHandoverContainerDto {
  @ApiProperty()
  @IsUUID("4")
  containerId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  returnLocationId?: string;

  @ApiPropertyOptional({ example: "Carrier rejected — damaged carton" })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
