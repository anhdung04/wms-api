import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateIf,
} from "class-validator";
import { PageRequest } from "~/@systems/utils/page.utils";
import { NSCycleCount } from "~/common/enums";

export class ListCycleCountDto extends PageRequest {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  warehouseId?: string;

  @ApiPropertyOptional({ enum: NSCycleCount.ESessionStatus })
  @IsOptional()
  @IsString()
  status?: NSCycleCount.ESessionStatus;
}

export class CreateCycleCountSessionDto {
  @ApiProperty()
  @IsUUID("4")
  warehouseId: string;

  @ApiProperty({ example: "Cycle count aisle A" })
  @IsString()
  @MaxLength(255)
  name: string;

  @ApiPropertyOptional({ example: "CC-2026-001" })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  code?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class AddCycleCountLineDto {
  @ApiPropertyOptional({
    description: "Prefer locking a specific inventory grain",
  })
  @ValidateIf((o) => !o.locationId || !o.productId)
  @IsUUID("4")
  inventoryId?: string;

  @ApiPropertyOptional()
  @ValidateIf((o) => !o.inventoryId)
  @IsUUID("4")
  locationId?: string;

  @ApiPropertyOptional()
  @ValidateIf((o) => !o.inventoryId)
  @IsUUID("4")
  productId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  lpnId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  batchNumber?: string;

  @ApiPropertyOptional({ example: "2027-01-31" })
  @IsOptional()
  @IsString()
  expiryDate?: string;
}

export class SubmitCycleCountLineDto {
  @ApiProperty()
  @IsUUID("4")
  detailId: string;

  @ApiProperty({ example: 12 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  countedQuantity: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class CompleteCycleCountDto {
  @ApiPropertyOptional({
    description:
      "Allow complete while PENDING lines remain (those lines are skipped)",
  })
  @IsOptional()
  @IsBoolean()
  forceCompleteWithPending?: boolean;
}
