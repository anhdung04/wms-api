import { DefEntityRepository } from 'ape-nestjs-typeorm3-kit'
import { PrimaryRepo } from '~/domains/primary/primary-base.repo'
import { RefreshTokenEntity } from './refresh-token.entity'

@DefEntityRepository(RefreshTokenEntity)
export class RefreshTokenRepo extends PrimaryRepo<RefreshTokenEntity> {}
