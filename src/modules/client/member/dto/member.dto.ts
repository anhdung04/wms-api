import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MinLength,
} from "class-validator";
import { NSMember } from "~/common/enums";
import { PageRequest } from "~/@systems/utils/page.utils";

export class CreateMemberDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  username: string;

  @ApiProperty()
  @IsString()
  @MinLength(6)
  password: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  fullName?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  avatar?: string;

  @ApiPropertyOptional({ enum: NSMember.EType })
  @IsEnum(NSMember.EType)
  @IsOptional()
  type?: NSMember.EType;

  @ApiPropertyOptional({ type: [String], description: "Role IDs to assign" })
  @IsArray()
  @IsOptional()
  @IsUUID("4", { each: true })
  roleIds?: string[];
}

export class UpdateUserInfoDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  fullName?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  avatar?: string;
}

export class UpdateMemberDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  fullName?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  avatar?: string;

  @ApiPropertyOptional({ enum: NSMember.EType })
  @IsEnum(NSMember.EType)
  @IsOptional()
  type?: NSMember.EType;

  @ApiPropertyOptional({ enum: NSMember.EStatus })
  @IsEnum(NSMember.EStatus)
  @IsOptional()
  status?: NSMember.EStatus;

  @ApiPropertyOptional({ type: [String], description: "Role IDs to assign" })
  @IsArray()
  @IsOptional()
  @IsUUID("4", { each: true })
  roleIds?: string[];
}


export class ListMemberDto extends PageRequest {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: NSMember.EStatus })
  @IsOptional()
  @IsEnum(NSMember.EStatus)
  status?: NSMember.EStatus;
}
