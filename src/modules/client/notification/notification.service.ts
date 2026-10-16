import { Injectable, Logger } from '@nestjs/common';
import { InjectRepo } from 'ape-nestjs-typeorm3-kit';
import { In, IsNull } from 'typeorm';
import { NotificationRepo } from '~/domains/primary';
import { clientSessionContext } from '../client-session.context';
import {
  ListNotificationDto,
  ReadNotificationDto,
  SendNotificationDto,
} from './dto/notification.dto';
import { NotificationGateway } from './notification.gateway';

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    @InjectRepo(NotificationRepo)
    private readonly notificationRepo: NotificationRepo,
    private readonly notificationGateway: NotificationGateway,
  ) {}

  async list(params: ListNotificationDto) {
    const { userName } = clientSessionContext;
    const where: any = { recipientUserId: userName };
    if (params.unreadOnly) {
      where.readAt = IsNull();
    }

    const pageIndex = Number(params.pageIndex) || 1;
    const pageSize = Number(params.pageSize) || 10;

    const [data, total] = await this.notificationRepo.findAndCount({
      where,
      order: { createdDate: 'DESC' },
      skip: (pageIndex - 1) * pageSize,
      take: pageSize,
    });

    return { data, total };
  }

  async unreadCount() {
    const { userName } = clientSessionContext;
    const count = await this.notificationRepo.count({
      where: { recipientUserId: userName, readAt: IsNull() } as any,
    });
    return { count };
  }

  async markRead(body: ReadNotificationDto) {
    const { userName } = clientSessionContext;
    if (!body.ids || body.ids.length === 0) {
      return { success: true };
    }

    await this.notificationRepo.update(
      { id: In(body.ids), recipientUserId: userName } as any,
      { readAt: new Date(), updatedBy: userName },
    );
    return { success: true };
  }

  async markAllRead() {
    const { userName } = clientSessionContext;
    await this.notificationRepo.update(
      { recipientUserId: userName, readAt: IsNull() } as any,
      { readAt: new Date(), updatedBy: userName },
    );
    return { success: true };
  }

  /**
   * Tạo thông báo trong DB và bắn realtime qua WebSocket cho người nhận.
   */
  async createAndEmit(
    tenantId: string,
    recipientUserId: string,
    payload: {
      title: string;
      body: string;
      referenceType?: string;
      referenceId?: string;
      channels?: string[];
    },
  ) {
    const row = {
      tenantId,
      recipientUserId,
      title: payload.title,
      body: payload.body,
      referenceType: payload.referenceType,
      referenceId: payload.referenceId,
      channels: payload.channels || ['IN_APP'],
      deliveredAt: new Date(),
      createdBy: 'SYSTEM',
    };

    const saved = await this.notificationRepo.save(row as any);

    // Emit event realtime
    this.notificationGateway.emitToUser(
      tenantId,
      recipientUserId,
      'notification:new',
      {
        id: (saved as any).id,
        title: payload.title,
        body: payload.body,
        referenceType: payload.referenceType,
        referenceId: payload.referenceId,
        createdAt: new Date().toISOString(),
      },
    );

    return saved;
  }

  /**
   * Endpoint thử nghiệm bắn thông báo cho chính user hiện tại.
   */
  async testEmit(dto: SendNotificationDto) {
    const { tenantId = 'default', userName } = clientSessionContext;
    const recipient = dto.recipientUserId || userName || 'admin';

    return this.createAndEmit(tenantId, recipient, {
      title: dto.title,
      body: dto.body,
      referenceType: dto.referenceType,
      referenceId: dto.referenceId,
      channels: dto.channels,
    });
  }
}
