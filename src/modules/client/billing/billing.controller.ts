import { Body, Param, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import { DefController, DefGet, DefPost } from "ape-nestjs-typeorm3-kit";
import { PERMISSION_CODES } from "~/common/enums/permission.config";
import { PermissionGuard, RequirePermissions } from "../@guards";
import { BillingService } from "./billing.service";
import {
  CreateContractDto,
  CreatePaymentDto,
  GenerateInvoiceDto,
  ListBillingEventDto,
  ListContractDto,
  ListInvoiceDto,
} from "./dto";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("billing")
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @DefGet("contracts")
  @RequirePermissions([PERMISSION_CODES.BILLING.VIEW])
  listContracts(@Query() params: ListContractDto) {
    return this.billingService.listContracts(params);
  }

  @DefPost("contracts")
  @RequirePermissions([PERMISSION_CODES.BILLING.CONTRACT_MANAGE])
  createContract(@Body() dto: CreateContractDto) {
    return this.billingService.createContract(dto);
  }

  @DefGet("contracts/:id")
  @RequirePermissions([PERMISSION_CODES.BILLING.VIEW])
  contractDetail(@Param("id") id: string) {
    return this.billingService.contractDetail(id);
  }

  @DefGet("events")
  @RequirePermissions([PERMISSION_CODES.BILLING.VIEW])
  listEvents(@Query() params: ListBillingEventDto) {
    return this.billingService.listEvents(params);
  }

  @DefGet("invoices")
  @RequirePermissions([PERMISSION_CODES.BILLING.VIEW])
  listInvoices(@Query() params: ListInvoiceDto) {
    return this.billingService.listInvoices(params);
  }

  @DefGet("invoices/:id")
  @RequirePermissions([PERMISSION_CODES.BILLING.VIEW])
  invoiceDetail(@Param("id") id: string) {
    return this.billingService.invoiceDetail(id);
  }

  @DefPost("invoices/generate")
  @RequirePermissions([PERMISSION_CODES.BILLING.INVOICE])
  generateInvoice(@Body() dto: GenerateInvoiceDto) {
    return this.billingService.generateInvoice(dto);
  }

  @DefPost("payments")
  @RequirePermissions([PERMISSION_CODES.BILLING.PAYMENT])
  createPayment(@Body() dto: CreatePaymentDto) {
    return this.billingService.createPayment(dto);
  }

  @DefGet("contracts/:id/ads")
  @RequirePermissions([PERMISSION_CODES.BILLING.VIEW])
  contractAds(@Param("id") id: string, @Query("days") days?: string) {
    const parsed = days ? Number(days) : 30;
    return this.billingService.getAverageDailyStorage(
      id,
      Number.isFinite(parsed) && parsed > 0 ? parsed : 30,
    );
  }

  @DefPost("snapshots/run")
  @RequirePermissions([PERMISSION_CODES.BILLING.CONTRACT_MANAGE])
  runSnapshot(@Query("contractId") contractId?: string) {
    return this.billingService.runStorageSnapshots(contractId);
  }
}
