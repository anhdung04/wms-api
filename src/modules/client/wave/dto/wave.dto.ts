import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from "class-validator";
import { PageRequest } from "~/@systems/utils/page.utils";
import { NSOutbound } from "~/common/enums";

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

export class ListWaveDto extends PageRequest {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  warehouseId?: string;

  @ApiPropertyOptional({ enum: NSOutbound.EWaveStatus })
  @IsOptional()
  @IsEnum(NSOutbound.EWaveStatus)
  status?: NSOutbound.EWaveStatus;
}

