import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from "class-validator";
import { NSInventory } from "~/common/enums";
import { PageRequest } from "~/@systems/utils/page.utils";

export class ListInventoryDto extends PageRequest {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  warehouseId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  productId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  locationId?: string;

  @ApiPropertyOptional({ enum: NSInventory.EStatus })
  @IsOptional()
  @IsEnum(NSInventory.EStatus)
  inventoryStatus?: NSInventory.EStatus;
}

/** Create or adjust stock. Positive delta required when creating new balance. */
export class AdjustInventoryDto {
  @ApiPropertyOptional({ description: "Existing inventory row; omit to create by product+location" })
  @IsOptional()
  @IsUUID("4")
  inventoryId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  productId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  locationId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  lpnId?: string;

  @ApiPropertyOptional({ enum: NSInventory.EStatus })
  @IsOptional()
  @IsEnum(NSInventory.EStatus)
  inventoryStatus?: NSInventory.EStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  batchNumber?: string;

  @ApiPropertyOptional({ example: "2027-01-31" })
  @IsOptional()
  @IsString()
  expiryDate?: string;

  @ApiProperty({ example: 5, description: "Signed qty delta (result must be >= 0)" })
  @IsInt()
  delta: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class MoveInventoryDto {
  @ApiProperty()
  @IsUUID("4")
  inventoryId: string;

  @ApiProperty()
  @IsUUID("4")
  toLocationId: string;

  @ApiProperty({ example: 3 })
  @IsInt()
  @Min(1)
  quantity: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class HoldInventoryDto {
  @ApiProperty()
  @IsUUID("4")
  inventoryId: string;

  @ApiPropertyOptional({ enum: [NSInventory.EStatus.QA_HOLD, NSInventory.EStatus.DAMAGED] })
  @IsOptional()
  @IsEnum(NSInventory.EStatus)
  targetStatus?: NSInventory.EStatus.QA_HOLD | NSInventory.EStatus.DAMAGED;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  quantity?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string;
}

export class ReleaseInventoryDto {
  @ApiProperty()
  @IsUUID("4")
  inventoryId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class ListInventoryTransactionDto extends PageRequest {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  warehouseId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  productId?: string;

  @ApiPropertyOptional({ enum: NSInventory.ETransactionType })
  @IsOptional()
  @IsEnum(NSInventory.ETransactionType)
  transactionType?: NSInventory.ETransactionType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  referenceType?: string;
}

