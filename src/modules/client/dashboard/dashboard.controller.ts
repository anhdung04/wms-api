import { Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import { DefController, DefGet } from "ape-nestjs-typeorm3-kit";
import { PERMISSION_CODES } from "~/common/enums/permission.config";
import { PermissionGuard, RequirePermissions } from "../@guards";
import { DashboardService } from "./dashboard.service";
import { DashboardFilterDto } from "./dto";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("dashboard")
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @DefGet("overview")
  @RequirePermissions([PERMISSION_CODES.DASHBOARD.VIEW])
  overview(@Query() filters: DashboardFilterDto) {
    return this.dashboardService.getOverview(filters);
  }
}
