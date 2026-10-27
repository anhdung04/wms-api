import { Body, Param, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import { DefController, DefGet, DefPost } from "ape-nestjs-typeorm3-kit";
import { PERMISSION_CODES } from "~/common/enums/permission.config";
import { PermissionGuard, RequirePermissions } from "../@guards";
import { AssignWaveTasksDto, CreateWaveDto, ListWaveDto } from "./dto";
import { WaveService } from "./wave.service";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("wave")
export class WaveController {
  constructor(private readonly waveService: WaveService) {}

  @DefGet()
  @RequirePermissions([PERMISSION_CODES.OUTBOUND.WAVE])
  list(@Query() params: ListWaveDto) {
    return this.waveService.list(params);
  }

  @DefPost()
  @RequirePermissions([PERMISSION_CODES.OUTBOUND.WAVE])
  create(@Body() dto: CreateWaveDto) {
    return this.waveService.create(dto);
  }

  @DefPost(":id/release")
  @RequirePermissions([PERMISSION_CODES.OUTBOUND.WAVE])
  release(@Param("id") id: string) {
    return this.waveService.release(id);
  }

  @DefPost(":id/assign")
  @RequirePermissions([PERMISSION_CODES.OUTBOUND.WAVE])
  assign(@Param("id") id: string, @Body() dto: AssignWaveTasksDto) {
    return this.waveService.assign(id, dto);
  }

  @DefPost(":id/complete")
  @RequirePermissions([PERMISSION_CODES.OUTBOUND.WAVE])
  complete(@Param("id") id: string) {
    return this.waveService.complete(id);
  }

  @DefPost(":id/cancel")
  @RequirePermissions([PERMISSION_CODES.OUTBOUND.WAVE])
  cancel(@Param("id") id: string) {
    return this.waveService.cancel(id);
  }

  @DefGet(":id")
  @RequirePermissions([PERMISSION_CODES.OUTBOUND.WAVE])
  detail(@Param("id") id: string) {
    return this.waveService.detail(id);
  }
}
