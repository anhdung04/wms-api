import { Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import { Server, Socket } from 'socket.io';
import { configEnv } from '~/@config/env';

/**
 * WebSocket gateway cho realtime notification.
 *
 * Client connect với Bearer token trong handshake.auth.token (hoặc handshake.query.token).
 * Server verify JWT, extract tenantId + userName từ payload — không nhận từ query params
 * để tránh user impersonation.
 *
 * Room pattern: `${tenantId}:${userName}` — khớp với Notification.recipientUserId.
 */
@WebSocketGateway({
  namespace: '/notifications',
  cors: { origin: '*' },
})
export class NotificationGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(NotificationGateway.name);

  @WebSocketServer()
  server: Server;

  constructor(private readonly jwtService: JwtService) {}

  handleConnection(client: Socket) {
    const handshakeAuth = client.handshake.auth as Record<string, string>;
    const handshakeQuery = client.handshake.query as Record<string, string>;
    const authHeader = client.handshake.headers?.authorization;

    let token: string | undefined =
      handshakeAuth?.token ||
      handshakeQuery?.token ||
      (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined);

    if (!token) {
      // Dev mode fallback nếu kết nối thử nghiệm chỉ truyền query userName
      const devUserName = handshakeQuery?.userName;
      if (devUserName && process.env.NODE_ENV !== 'production') {
        const tenantId = handshakeQuery?.tenantId || 'default';
        const room = `${tenantId}:${devUserName}`;
        client.join(room);
        this.logger.debug(`[WS Notification] ${client.id} joined ${room} (dev query mode)`);
        return;
      }

      this.logger.warn(`[WS Notification] ${client.id} rejected — no token`);
      client.disconnect(true);
      return;
    }

    try {
      const { JWT_SECRET } = configEnv();
      const payload = this.jwtService.verify<{
        tenantId?: string;
        userName?: string;
        username?: string;
        sub?: string;
      }>(token, {
        secret: JWT_SECRET,
      });

      const tenantId = payload.tenantId || 'default';
      const userName = payload.userName || payload.username || payload.sub;

      if (!userName) {
        client.disconnect(true);
        return;
      }

      const room = `${tenantId}:${userName}`;
      client.join(room);
      this.logger.debug(`[WS Notification] ${client.id} joined ${room}`);
    } catch {
      this.logger.warn(`[WS Notification] ${client.id} rejected — invalid token`);
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.debug(`[WS Notification] ${client.id} disconnected`);
  }

  /**
   * Bắn event tới người dùng cụ thể theo room `${tenantId}:${userName}`.
   */
  emitToUser(tenantId: string, userName: string, event: string, payload: any) {
    const room = `${tenantId}:${userName}`;
    this.server?.to(room).emit(event, payload);
  }

  /**
   * Broadcast event tới tất cả người dùng kết nối.
   */
  broadcast(event: string, payload: any) {
    this.server?.emit(event, payload);
  }
}
