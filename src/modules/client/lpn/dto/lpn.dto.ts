import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
} from "class-validator";
import { NSLpn } from "~/common/enums";
import { PageRequest } from "~/@systems/utils/page.utils";

export class CreateLpnDto {
  @ApiProperty({ example: "LPN-0001" })
  @IsString()
  @Length(1, 50)
  lpnNumber: string;

  @ApiProperty()
  @IsUUID("4")
  warehouseId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  locationId?: string;

  @ApiPropertyOptional({ enum: NSLpn.EStatus })
  @IsOptional()
  @IsEnum(NSLpn.EStatus)
  status?: NSLpn.EStatus;
}

export class UpdateLpnDto extends PartialType(CreateLpnDto) {}

export class ListLpnDto extends PageRequest {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  warehouseId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  search?: string;

  @ApiPropertyOptional({ enum: NSLpn.EStatus })
  @IsOptional()
  @IsEnum(NSLpn.EStatus)
  status?: NSLpn.EStatus;
}
