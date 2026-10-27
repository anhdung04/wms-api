import { Body, Param, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { DefController, DefGet, DefPost } from "ape-nestjs-typeorm3-kit";
import { PERMISSION_CODES } from "~/common/enums/permission.config";
import { PermissionGuard, RequirePermissions } from "../@guards";
import {
  AdjustInventoryDto,
  HoldInventoryDto,
  ListInventoryDto,
  ListInventoryTransactionDto,
  MoveInventoryDto,
  ReleaseInventoryDto,
} from "./dto";
import { InventoryService } from "./inventory.service";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("inventory")
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @DefGet()
  @RequirePermissions([PERMISSION_CODES.INVENTORY.VIEW])
  list(@Query() params: ListInventoryDto) {
    return this.inventoryService.list(params);
  }

  @DefGet("transactions")
  @RequirePermissions([PERMISSION_CODES.INVENTORY.VIEW])
  @ApiOperation({ summary: "Danh sách lịch sử giao dịch tồn kho (Thẻ kho)" })
  listTransactions(@Query() params: ListInventoryTransactionDto) {
    return this.inventoryService.listTransactions(params);
  }

  @DefPost("export-excel")
  @RequirePermissions([PERMISSION_CODES.INVENTORY.VIEW])
  @ApiOperation({ summary: "Xuất dữ liệu tồn kho ra Excel (Streaming/In-memory)" })
  exportExcel(@Body() data: ListInventoryDto) {
    return this.inventoryService.exportExcel(data);
  }

  @DefPost("adjust")
  @RequirePermissions([PERMISSION_CODES.INVENTORY.ADJUST])
  adjust(@Body() dto: AdjustInventoryDto) {
    return this.inventoryService.adjust(dto);
  }

  @DefPost("move")
  @RequirePermissions([PERMISSION_CODES.INVENTORY.MOVE])
  move(@Body() dto: MoveInventoryDto) {
    return this.inventoryService.move(dto);
  }

  @DefPost("hold")
  @RequirePermissions([PERMISSION_CODES.INVENTORY.HOLD])
  hold(@Body() dto: HoldInventoryDto) {
    return this.inventoryService.hold(dto);
  }

  @DefPost("release")
  @RequirePermissions([PERMISSION_CODES.INVENTORY.HOLD])
  release(@Body() dto: ReleaseInventoryDto) {
    return this.inventoryService.release(dto);
  }

  @DefGet(":id")
  @RequirePermissions([PERMISSION_CODES.INVENTORY.VIEW])
  detail(@Param("id") id: string) {
    return this.inventoryService.detail(id);
  }
}
