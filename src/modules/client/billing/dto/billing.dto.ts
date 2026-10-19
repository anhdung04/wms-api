import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsArray,
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from "class-validator";

import { Type } from "class-transformer";
import { PageRequest } from "~/@systems/utils/page.utils";
import { NSBilling } from "~/common/enums";

export class ListContractDto extends PageRequest {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  warehouseId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  customerId?: string;

  @ApiPropertyOptional({ enum: NSBilling.EContractStatus })
  @IsOptional()
  @IsEnum(NSBilling.EContractStatus)
  status?: NSBilling.EContractStatus;
}

export class CreateContractDto {
  @ApiProperty({ example: "CTR-2026-001" })
  @IsString()
  @MaxLength(50)
  contractNumber: string;

  @ApiProperty()
  @IsUUID("4")
  customerId: string;

  @ApiProperty()
  @IsUUID("4")
  warehouseId: string;

  @ApiProperty({ example: 1000, description: "Storage fee per unit per snapshot" })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  storageRatePerUnit: number;

  @ApiProperty({ example: 500, description: "Handling fee per event unit" })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  handlingRatePerUnit: number;

  @ApiPropertyOptional({ example: "VND" })
  @IsOptional()
  @IsString()
  @MaxLength(3)
  currency?: string;

  @ApiProperty({ example: "2026-01-01" })
  @IsDateString()
  effectiveFrom: string;

  @ApiPropertyOptional({ example: "2026-12-31" })
  @IsOptional()
  @IsDateString()
  effectiveTo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;

  @ApiPropertyOptional({ type: [String], description: "Tài liệu / hợp đồng đính kèm (S3/Storage keys hoặc URLs)" })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  documents?: string[];
}


export class ListBillingEventDto extends PageRequest {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  contractId?: string;

  @ApiPropertyOptional({ enum: NSBilling.EBillingEventType })
  @IsOptional()
  @IsEnum(NSBilling.EBillingEventType)
  eventType?: NSBilling.EBillingEventType;
}

export class GenerateInvoiceDto {
  @ApiProperty()
  @IsUUID("4")
  contractId: string;

  @ApiProperty({ example: "2026-08-01" })
  @IsDateString()
  periodStart: string;

  @ApiProperty({ example: "2026-08-31" })
  @IsDateString()
  periodEnd: string;
}

export class ListInvoiceDto extends PageRequest {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  contractId?: string;

  @ApiPropertyOptional({ enum: NSBilling.EInvoiceStatus })
  @IsOptional()
  @IsEnum(NSBilling.EInvoiceStatus)
  status?: NSBilling.EInvoiceStatus;
}

export class CreatePaymentDto {
  @ApiProperty()
  @IsUUID("4")
  invoiceId: string;

  @ApiProperty({ example: 150000 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount: number;

  @ApiPropertyOptional({ example: "BANK_TRANSFER" })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  method?: string;

  @ApiPropertyOptional({ example: "TXN-001" })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  reference?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}
