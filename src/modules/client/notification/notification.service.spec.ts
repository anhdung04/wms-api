import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { NotificationGateway } from './notification.gateway';
import { NotificationService } from './notification.service';
import { NotificationRepo } from '~/domains/primary';

describe('NotificationGateway & NotificationService', () => {
  let gateway: NotificationGateway;
  let service: NotificationService;
  let jwtService: JwtService;

  const mockRepo = {
    findAndCount: jest.fn(),
    count: jest.fn().mockResolvedValue(5),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
    save: jest.fn().mockImplementation((val) => Promise.resolve({ id: 'uuid-1', ...val })),
  };

  const mockServer = {
    to: jest.fn().mockReturnThis(),
    emit: jest.fn(),
  };

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationGateway,
        NotificationService,
        {
          provide: JwtService,
          useValue: {
            verify: jest.fn().mockReturnValue({
              tenantId: 'tenant-test',
              userName: 'test-user',
            }),
          },
        },
        {
          provide: NotificationRepo,
          useValue: mockRepo,
        },
      ],
    }).compile();

    gateway = module.get<NotificationGateway>(NotificationGateway);
    service = module.get<NotificationService>(NotificationService);
    jwtService = module.get<JwtService>(JwtService);
    gateway.server = mockServer as any;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(gateway).toBeDefined();
    expect(service).toBeDefined();
  });

  describe('NotificationGateway', () => {
    it('should reject client connection if no token is provided', () => {
      const mockClient = {
        id: 'client-1',
        handshake: { auth: {}, query: {}, headers: {} },
        disconnect: jest.fn(),
      } as any;

      gateway.handleConnection(mockClient);
      expect(mockClient.disconnect).toHaveBeenCalledWith(true);
    });

    it('should authenticate client and join room when valid JWT token is provided', () => {
      const mockClient = {
        id: 'client-2',
        handshake: { auth: { token: 'valid-token' }, query: {}, headers: {} },
        join: jest.fn(),
        disconnect: jest.fn(),
      } as any;

      gateway.handleConnection(mockClient);
      expect(jwtService.verify).toHaveBeenCalled();
      expect(mockClient.join).toHaveBeenCalledWith('tenant-test:test-user');
      expect(mockClient.disconnect).not.toHaveBeenCalled();
    });

    it('should emit event to specific user room', () => {
      gateway.emitToUser('tenant-test', 'test-user', 'notification:new', { title: 'Test' });
      expect(mockServer.to).toHaveBeenCalledWith('tenant-test:test-user');
      expect(mockServer.emit).toHaveBeenCalledWith('notification:new', { title: 'Test' });
    });
  });

  describe('NotificationService', () => {
    it('should return unread count', async () => {
      const res = await service.unreadCount();
      expect(res).toEqual({ count: 5 });
    });

    it('should create notification in repo and emit via gateway', async () => {
      const emitSpy = jest.spyOn(gateway, 'emitToUser');
      const res = await service.createAndEmit('tenant-test', 'test-user', {
        title: 'New Inbound Task',
        body: 'Task #123 has been received',
      });

      expect(mockRepo.save).toHaveBeenCalled();
      expect(res).toHaveProperty('id', 'uuid-1');
      expect(emitSpy).toHaveBeenCalledWith(
        'tenant-test',
        'test-user',
        'notification:new',
        expect.objectContaining({
          id: 'uuid-1',
          title: 'New Inbound Task',
          body: 'Task #123 has been received',
        }),
      );
    });
  });
});
