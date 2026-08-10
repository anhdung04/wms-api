import { Module, Global } from "@nestjs/common";
import { PrimaryRepoModule } from "~/domains/primary/primary-repo.module";
import { OutboxService } from "./outbox.service";

@Global()
@Module({
  imports: [PrimaryRepoModule],
  providers: [OutboxService],
  exports: [OutboxService],
})
export class OutboxModule {}
