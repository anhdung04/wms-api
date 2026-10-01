import { Module } from "@nestjs/common";
import { PrimaryRepoModule } from "~/domains/primary/primary-repo.module";
import { ApiKeyGuard } from "../@guards/api-key-auth";
import { PartnerApiAuditInterceptor } from "./partner-api-audit.interceptor";
import { PartnerController } from "./partner.controller";
import { PartnerService } from "./partner.service";

@Module({
  imports: [PrimaryRepoModule],
  controllers: [PartnerController],
  providers: [PartnerService, ApiKeyGuard, PartnerApiAuditInterceptor],
})
export class PartnerModule {}
