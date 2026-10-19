import { Test, TestingModule } from "@nestjs/testing";
import { MemberService } from "./member.service";
import { MemberRepo, RoleRepo } from "~/domains/primary";
import { NSMember } from "~/common/enums";
import securityHelper from "~/@core/helpers/security.helper";

jest.mock("typeorm-transactional", () => ({
  Transactional: () => () => undefined,
}));

jest.mock("~/@core/helpers/security.helper", () => ({
  __esModule: true,
  default: {
    hash: jest.fn().mockResolvedValue("hashed-password"),
    compare: jest.fn(),
  },
}));


jest.mock("../client-session.context", () => ({
  clientSessionContext: {
    tenantId: "tenant-001",
    memberId: "member-001",
  },
}));

describe("MemberService", () => {
  let service: MemberService;
  let mockMemberRepo: any;
  let mockRoleRepo: any;

  beforeEach(async () => {
    mockMemberRepo = {
      findOne: jest.fn(),
      findPagination: jest.fn(),
      create: jest.fn((dto) => ({ ...dto, id: "mem-new-1" })),
      save: jest.fn((entity) => Promise.resolve(entity)),
    };

    mockRoleRepo = {
      find: jest.fn().mockResolvedValue([]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MemberService,
        { provide: MemberRepo, useValue: mockMemberRepo },
        { provide: RoleRepo, useValue: mockRoleRepo },
      ],
    }).compile();

    service = module.get<MemberService>(MemberService);
  });

  it("should create a member with avatar", async () => {
    mockMemberRepo.findOne.mockResolvedValue(null);

    const result = await service.create({
      username: "john.doe",
      password: "password123",
      fullName: "John Doe",
      avatar: "http://localhost:4001/public/documents/john-avatar.png",
    });

    expect(result.username).toBe("john.doe");
    expect(result.avatar).toBe("http://localhost:4001/public/documents/john-avatar.png");
    expect(mockMemberRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        avatar: "http://localhost:4001/public/documents/john-avatar.png",
      }),
    );
  });

  it("should update user info (avatar and fullName) for current member", async () => {
    const existing = {
      id: "member-001",
      tenantId: "tenant-001",
      username: "john.doe",
      fullName: "John Old",
      avatar: "old-avatar.png",
    };
    mockMemberRepo.findOne.mockResolvedValue(existing);

    const result = await service.updateUserInfo("member-001", {
      fullName: "John New",
      avatar: "http://localhost:4001/public/documents/new-avatar.png",
    });

    expect(result.fullName).toBe("John New");
    expect(result.avatar).toBe("http://localhost:4001/public/documents/new-avatar.png");
    expect(mockMemberRepo.save).toHaveBeenCalled();
  });
});
