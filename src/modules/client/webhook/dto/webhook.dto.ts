import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
} from "class-validator";
import { PageRequest } from "~/@systems/utils/page.utils";
import { NSWebhook } from "~/common/enums";

export class ListWebhookEndpointDto extends PageRequest {}

export class CreateWebhookEndpointDto {
  @ApiProperty({ example: "https://partner.example.com/hooks/wms" })
  @IsUrl({ require_tld: false })
  @MaxLength(500)
  url: string;

  @ApiProperty({ enum: NSWebhook.EEvent, isArray: true })
  @IsArray()
  @ArrayMinSize(1)
  @IsEnum(NSWebhook.EEvent, { each: true })
  events: NSWebhook.EEvent[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  secret?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;
}

export class UpdateWebhookEndpointDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl({ require_tld: false })
  @MaxLength(500)
  url?: string;

  @ApiPropertyOptional({ enum: NSWebhook.EEvent, isArray: true })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsEnum(NSWebhook.EEvent, { each: true })
  events?: NSWebhook.EEvent[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  secret?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;
}

export class ListWebhookDeliveryDto extends PageRequest {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  webhookEndpointId?: string;
}
