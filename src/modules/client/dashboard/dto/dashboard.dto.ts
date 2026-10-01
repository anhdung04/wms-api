import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsUUID } from "class-validator";

export class DashboardFilterDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  warehouseId?: string;
}
