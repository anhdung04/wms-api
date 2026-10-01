import { Body, Param, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import { DefController, DefGet, DefPost } from "ape-nestjs-typeorm3-kit";
import { PERMISSION_CODES } from "~/common/enums/permission.config";
import { PermissionGuard, RequirePermissions } from "../@guards";
import {
  AddCycleCountLineDto,
  CompleteCycleCountDto,
  CreateCycleCountSessionDto,
  ListCycleCountDto,
  SubmitCycleCountLineDto,
} from "./dto";
import { CycleCountService } from "./cycle-count.service";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("cycle-count")
export class CycleCountController {
  constructor(private readonly cycleCountService: CycleCountService) {}

  @DefGet()
  @RequirePermissions([PERMISSION_CODES.CYCLE_COUNT.VIEW])
  list(@Query() params: ListCycleCountDto) {
    return this.cycleCountService.list(params);
  }

  @DefGet(":id")
  @RequirePermissions([PERMISSION_CODES.CYCLE_COUNT.VIEW])
  detail(@Param("id") id: string) {
    return this.cycleCountService.detail(id);
  }

  @DefPost()
  @RequirePermissions([PERMISSION_CODES.CYCLE_COUNT.CREATE])
  create(@Body() dto: CreateCycleCountSessionDto) {
    return this.cycleCountService.create(dto);
  }

  @DefPost(":id/lines")
  @RequirePermissions([PERMISSION_CODES.CYCLE_COUNT.CREATE])
  addLine(@Param("id") id: string, @Body() dto: AddCycleCountLineDto) {
    return this.cycleCountService.addLine(id, dto);
  }

  @DefPost(":id/start")
  @RequirePermissions([PERMISSION_CODES.CYCLE_COUNT.COUNT])
  start(@Param("id") id: string) {
    return this.cycleCountService.start(id);
  }

  @DefPost(":id/submit-line")
  @RequirePermissions([PERMISSION_CODES.CYCLE_COUNT.COUNT])
  submitLine(@Param("id") id: string, @Body() dto: SubmitCycleCountLineDto) {
    return this.cycleCountService.submitLine(id, dto);
  }

  @DefPost(":id/complete")
  @RequirePermissions([PERMISSION_CODES.CYCLE_COUNT.COMPLETE])
  complete(@Param("id") id: string, @Body() dto: CompleteCycleCountDto) {
    return this.cycleCountService.complete(id, dto);
  }

  @DefPost(":id/cancel")
  @RequirePermissions([PERMISSION_CODES.CYCLE_COUNT.CANCEL])
  cancel(@Param("id") id: string) {
    return this.cycleCountService.cancel(id);
  }
}
