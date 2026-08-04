import { SetMetadata } from "@nestjs/common";
import { PermissionCode } from "~/common/enums/permission.config";

export const REQUIRED_PERMISSIONS_KEY = "requiredPermissions";

export const RequirePermissions = (permissions: PermissionCode[]) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions);
