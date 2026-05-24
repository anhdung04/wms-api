import { MemberEntity } from '~/domains/primary'
import { DefEntityRepository } from 'ape-nestjs-typeorm3-kit'
import { PrimaryRepo } from '../primary-base.repo'

@DefEntityRepository(MemberEntity)
export class MemberRepo extends PrimaryRepo<MemberEntity> {}
