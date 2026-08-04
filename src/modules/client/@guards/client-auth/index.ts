import { Module } from "@nestjs/common";
import { PrimaryRepoModule } from "~/domains/primary/primary-repo.module";
import { ClientAuthStrategy } from "./client-auth.strategy";
import { ClientAuthGuard } from "./client-auth.guard";
import { PermissionGuard } from "../permission/permission.guard";

@Module({
  imports: [PrimaryRepoModule],
  providers: [ClientAuthGuard, ClientAuthStrategy, PermissionGuard],
  exports: [ClientAuthGuard, PermissionGuard],
})
export class ClientAuthModule {}
