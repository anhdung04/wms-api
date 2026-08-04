import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import {
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
} from "class-validator";
import { NSRole } from "~/common/enums";
import { PageRequest } from "~/@systems/utils/page.utils";

export class CreateRoleDto {
  @ApiProperty({ example: "Admin" })
  @IsString()
  @Length(1, 255)
  name: string;

  @ApiPropertyOptional({ example: "Quản trị viên hệ thống" })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({
    enum: NSRole.EStatus,
    default: NSRole.EStatus.ACTIVE,
  })
  @IsEnum(NSRole.EStatus)
  @IsOptional()
  status?: NSRole.EStatus = NSRole.EStatus.ACTIVE;

  @ApiPropertyOptional({
    description: "Danh sách mã quyền (permission codes)",
    type: [String],
  })
  @IsArray()
  @IsOptional()
  permissionCodes?: string[];
}

export class UpdateRoleDto extends PartialType(CreateRoleDto) {
  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @IsOptional()
  @IsUUID("4", { each: true })
  memberIds?: string[];
}

export class ListRoleDto extends PageRequest {
  @ApiPropertyOptional({ example: "Admin" })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ example: "Admin" })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: NSRole.EStatus })
  @IsOptional()
  @IsEnum(NSRole.EStatus)
  status?: NSRole.EStatus;
}
