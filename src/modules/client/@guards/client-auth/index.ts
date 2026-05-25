// client/@guards/client-jwt-auth.module.ts

import { Module } from '@nestjs/common'
import { PrimaryRepoModule } from '~/domains/primary/primary-repo.module'
import { ClientAuthStrategy } from './client-auth.strategy'
import { ClientAuthGuard } from './client-auth.guard'

@Module({
  imports: [PrimaryRepoModule],
  providers: [ClientAuthGuard, ClientAuthStrategy],
  exports: [ClientAuthGuard],
})
export class ClientAuthModule {}
