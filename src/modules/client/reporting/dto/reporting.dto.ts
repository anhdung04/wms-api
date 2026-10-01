import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsDateString, IsOptional, IsUUID } from "class-validator";

export class InventoryReportFilterDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  warehouseId?: string;
}

export class BillingReportFilterDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  warehouseId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  customerId?: string;

  @ApiPropertyOptional({ example: "2026-08-01" })
  @IsOptional()
  @IsDateString()
  periodStart?: string;

  @ApiPropertyOptional({ example: "2026-08-31" })
  @IsOptional()
  @IsDateString()
  periodEnd?: string;
}
