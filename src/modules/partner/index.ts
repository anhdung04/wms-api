import { Module } from "@nestjs/common";
import { PrimaryRepoModule } from "~/domains/primary/primary-repo.module";
import { ApiKeyGuard } from "../@guards/api-key-auth";
import { PartnerController } from "./partner.controller";
import { PartnerService } from "./partner.service";

@Module({
  imports: [PrimaryRepoModule],
  controllers: [PartnerController],
  providers: [PartnerService, ApiKeyGuard],
})
export class PartnerModule {}
