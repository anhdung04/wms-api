import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import { IsEnum, IsOptional, IsString, IsUUID, Length } from "class-validator";
import { NSCatalog } from "~/common/enums";
import { PageRequest } from "~/@systems/utils/page.utils";

export class CreateCategoryDto {
  @ApiProperty({ example: "Thời trang nam" })
  @IsString()
  @Length(1, 255)
  name: string;

  @ApiProperty({ example: "CAT-FASHION-M" })
  @IsString()
  @Length(1, 50)
  code: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  parentId?: string;

  @ApiPropertyOptional({ enum: NSCatalog.EStatus })
  @IsEnum(NSCatalog.EStatus)
  @IsOptional()
  status?: NSCatalog.EStatus;
}

export class UpdateCategoryDto extends PartialType(CreateCategoryDto) {}

export class ListCategoryDto extends PageRequest {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: NSCatalog.EStatus })
  @IsOptional()
  @IsEnum(NSCatalog.EStatus)
  status?: NSCatalog.EStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  parentId?: string;
}
