import { Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import { DefController, DefGet } from "ape-nestjs-typeorm3-kit";
import { PERMISSION_CODES } from "~/common/enums/permission.config";
import { PermissionGuard, RequirePermissions } from "../@guards";
import { ReportingService } from "./reporting.service";
import { BillingReportFilterDto, InventoryReportFilterDto } from "./dto";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("reporting")
export class ReportingController {
  constructor(private readonly reportingService: ReportingService) {}

  @DefGet("inventory-by-product")
  @RequirePermissions([PERMISSION_CODES.REPORTING.VIEW])
  inventoryByProduct(@Query() filters: InventoryReportFilterDto) {
    return this.reportingService.inventoryByProduct(filters);
  }

  @DefGet("inventory-by-location")
  @RequirePermissions([PERMISSION_CODES.REPORTING.VIEW])
  inventoryByLocation(@Query() filters: InventoryReportFilterDto) {
    return this.reportingService.inventoryByLocation(filters);
  }

  @DefGet("billing-by-customer")
  @RequirePermissions([PERMISSION_CODES.REPORTING.VIEW])
  billingByCustomer(@Query() filters: BillingReportFilterDto) {
    return this.reportingService.billingByCustomer(filters);
  }
}
