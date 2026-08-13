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
