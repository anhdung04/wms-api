import { Body, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { DefController, DefGet, DefPost } from 'ape-nestjs-typeorm3-kit';
import {
  ListNotificationDto,
  ReadNotificationDto,
  SendNotificationDto,
} from './dto/notification.dto';
import { NotificationService } from './notification.service';

@ApiTags('Client Notifications')
@DefController('notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @DefGet()
  @ApiOperation({ summary: 'Danh sách thông báo của người dùng' })
  list(@Query() params: ListNotificationDto) {
    return this.notificationService.list(params);
  }

  @DefPost('unread-count')
  @ApiOperation({ summary: 'Số lượng thông báo chưa đọc' })
  unreadCount() {
    return this.notificationService.unreadCount();
  }

  @DefPost('read')
  @ApiOperation({ summary: 'Đánh dấu các thông báo đã đọc' })
  read(@Body() body: ReadNotificationDto) {
    return this.notificationService.markRead(body);
  }

  @DefPost('read-all')
  @ApiOperation({ summary: 'Đánh dấu tất cả thông báo đã đọc' })
  readAll() {
    return this.notificationService.markAllRead();
  }

  @DefPost('test-emit')
  @ApiOperation({ summary: 'Bắn thử nghiệm một thông báo realtime' })
  testEmit(@Body() body: SendNotificationDto) {
    return this.notificationService.testEmit(body);
  }
}
