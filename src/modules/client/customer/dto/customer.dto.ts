import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import { IsEnum, IsOptional, IsString, Length, MaxLength } from "class-validator";
import { NSCatalog } from "~/common/enums";
import { PageRequest } from "~/@systems/utils/page.utils";

export class CreateCustomerDto {
  @ApiProperty()
  @IsString()
  @Length(1, 255)
  name: string;

  @ApiProperty()
  @IsString()
  @Length(1, 50)
  code: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  contactInfo?: string;

  @ApiPropertyOptional({ enum: NSCatalog.EStatus })
  @IsEnum(NSCatalog.EStatus)
  @IsOptional()
  status?: NSCatalog.EStatus;
}

export class UpdateCustomerDto extends PartialType(CreateCustomerDto) {}

export class ListCustomerDto extends PageRequest {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: NSCatalog.EStatus })
  @IsOptional()
  @IsEnum(NSCatalog.EStatus)
  status?: NSCatalog.EStatus;
}
