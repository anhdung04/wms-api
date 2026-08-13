import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  ArrayMinSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from "class-validator";

export class CreateWaveDto {
  @ApiProperty()
  @IsUUID("4")
  warehouseId: string;

  @ApiProperty({
    type: [String],
    description: "Outbound IDs (ALLOCATED or PARTIALLY_ALLOCATED)",
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID("4", { each: true })
  outboundIds: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}

export class AssignWaveTasksDto {
  @ApiProperty({ description: "Picker member to assign" })
  @IsUUID("4")
  memberId: string;

  @ApiPropertyOptional({
    type: [String],
    description: "Omit to assign all PENDING tasks in the wave",
  })
  @IsOptional()
  @IsArray()
  @IsUUID("4", { each: true })
  pickTaskIds?: string[];
}
