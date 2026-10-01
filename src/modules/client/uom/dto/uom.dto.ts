import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import { IsEnum, IsOptional, IsString, Length } from "class-validator";
import { NSCatalog } from "~/common/enums";
import { PageRequest } from "~/@systems/utils/page.utils";

export class CreateUomDto {
  @ApiProperty({ example: "Cái" })
  @IsString()
  @Length(1, 50)
  name: string;

  @ApiProperty({ example: "EA" })
  @IsString()
  @Length(1, 10)
  abbreviation: string;

  @ApiPropertyOptional({ enum: NSCatalog.EStatus })
  @IsEnum(NSCatalog.EStatus)
  @IsOptional()
  status?: NSCatalog.EStatus;
}

export class UpdateUomDto extends PartialType(CreateUomDto) {}

export class ListUomDto extends PageRequest {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: NSCatalog.EStatus })
  @IsOptional()
  @IsEnum(NSCatalog.EStatus)
  status?: NSCatalog.EStatus;
}
