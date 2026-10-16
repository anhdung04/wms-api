import { NotificationEntity } from './notification.entity';
import { DefEntityRepository } from 'ape-nestjs-typeorm3-kit';
import { PrimaryRepo } from '../primary-base.repo';

@DefEntityRepository(NotificationEntity)
export class NotificationRepo extends PrimaryRepo<NotificationEntity> {}
