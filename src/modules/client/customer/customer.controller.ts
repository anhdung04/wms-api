import { Body, Param, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import {
  DefController,
  DefGet,
  DefPatch,
  DefPost,
} from "ape-nestjs-typeorm3-kit";
import { PERMISSION_CODES } from "~/common/enums/permission.config";
import { PermissionGuard, RequirePermissions } from "../@guards";
import { CreateCustomerDto, ListCustomerDto, UpdateCustomerDto } from "./dto";
import { CustomerService } from "./customer.service";

@ApiBearerAuth("bearer")
@UseGuards(PermissionGuard)
@DefController("customers")
export class CustomerController {
  constructor(private readonly service: CustomerService) {}

  @DefGet()
  @RequirePermissions([PERMISSION_CODES.SETTING_CUSTOMER.VIEW])
  list(@Query() params: ListCustomerDto) {
    return this.service.list(params);
  }

  @DefGet(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_CUSTOMER.VIEW])
  detail(@Param("id") id: string) {
    return this.service.detail(id);
  }

  @DefPost()
  @RequirePermissions([PERMISSION_CODES.SETTING_CUSTOMER.CREATE])
  create(@Body() data: CreateCustomerDto) {
    return this.service.create(data);
  }

  @DefPatch(":id")
  @RequirePermissions([PERMISSION_CODES.SETTING_CUSTOMER.UPDATE])
  update(@Param("id") id: string, @Body() data: UpdateCustomerDto) {
    return this.service.update(id, data);
  }

  @DefPost("active/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_CUSTOMER.UPDATE])
  active(@Param("id") id: string) {
    return this.service.active(id);
  }

  @DefPost("inactive/:id")
  @RequirePermissions([PERMISSION_CODES.SETTING_CUSTOMER.UPDATE])
  inActive(@Param("id") id: string) {
    return this.service.inActive(id);
  }
}
