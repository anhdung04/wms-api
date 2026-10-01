import { Test, TestingModule } from "@nestjs/testing";
import { JwtService } from "@nestjs/jwt";
import { UnauthorizedException } from "@nestjs/common";
import { MemberAuthService } from "./member-auth.service";
import { MemberRepo, RefreshTokenRepo } from "~/domains/primary";
import { NSMember } from "~/common/enums";
import securityHelper from "~/@core/helpers/security.helper";

jest.mock("~/@config/env", () => ({
  configEnv: () => ({
    JWT_REFRESH_TOKEN_EXPIRY: "7d",
    JWT_REFRESH_TOKEN_SECRET: "test-refresh-secret",
    JWT_SECRET: "test-secret",
    JWT_EXPIRY: "15m",
  }),
}));

jest.mock("~/@core/helpers/security.helper", () => ({
  __esModule: true,
  default: {
    hash: jest.fn(),
    compare: jest.fn(),
  },
}));

describe("MemberAuthService", () => {
  let service: MemberAuthService;
  let memberRepo: jest.Mocked<Pick<MemberRepo, "findOne">>;
  let refreshTokenRepo: jest.Mocked<
    Pick<RefreshTokenRepo, "find" | "save" | "update">
  >;
  let jwtService: jest.Mocked<Pick<JwtService, "signAsync" | "decode" | "verifyAsync">>;

  const member = {
    id: "member-1",
    tenantId: "tenant-1",
    username: "admin",
    password: "hashed",
    fullName: "Admin",
    type: NSMember.EType.TENANT_MASTER,
    status: NSMember.EStatus.ACTIVE,
    createdBy: null,
    updatedBy: null,
  } as any;

  beforeEach(async () => {
    memberRepo = {
      findOne: jest.fn(),
    };
    refreshTokenRepo = {
      find: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
    };
    jwtService = {
      signAsync: jest.fn().mockResolvedValue("token"),
      decode: jest.fn().mockReturnValue({ exp: Math.floor(Date.now() / 1000) + 3600 }),
      verifyAsync: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MemberAuthService,
        { provide: JwtService, useValue: jwtService },
        { provide: MemberRepo, useValue: memberRepo },
        { provide: RefreshTokenRepo, useValue: refreshTokenRepo },
      ],
    }).compile();

    service = module.get(MemberAuthService);
    jest.clearAllMocks();
  });

  describe("login", () => {
    it("returns access + refresh tokens on valid credentials", async () => {
      memberRepo.findOne.mockResolvedValue(member);
      (securityHelper.compare as jest.Mock).mockResolvedValue(true);
      (securityHelper.hash as jest.Mock).mockResolvedValue("refresh-hash");
      refreshTokenRepo.save.mockResolvedValue({} as any);

      const result = await service.login({
        username: "admin",
        password: "secret1",
      });

      expect(result.tokenType).toBe("Bearer");
      expect(result.accessToken).toBe("token");
      expect(result.refreshToken).toBe("token");
      expect(result.member).not.toHaveProperty("password");
      expect(jwtService.signAsync).toHaveBeenCalled();
      expect(refreshTokenRepo.save).toHaveBeenCalled();
      expect(memberRepo.findOne).toHaveBeenCalledWith(
        expect.objectContaining({ where: { username: "admin" } }),
      );
    });

    it("throws UnauthorizedException for bad password", async () => {
      memberRepo.findOne.mockResolvedValue(member);
      (securityHelper.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        service.login({
          username: "admin",
          password: "wrong",
        }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it("throws UnauthorizedException when member missing", async () => {
      memberRepo.findOne.mockResolvedValue(null);

      await expect(
        service.login({
          username: "nobody",
          password: "secret1",
        }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });

  describe("logout", () => {
    it("revokes matching refresh token", async () => {
      const record = {
        id: "rt-1",
        tokenHash: "hash",
        expiresAt: new Date(Date.now() + 60_000),
      };
      refreshTokenRepo.find.mockResolvedValue([record] as any);
      (securityHelper.compare as jest.Mock).mockResolvedValue(true);
      refreshTokenRepo.update.mockResolvedValue({} as any);

      const result = await service.logout("member-1", "raw-refresh");

      expect(result).toEqual({ ok: true });
      expect(refreshTokenRepo.update).toHaveBeenCalledWith("rt-1", {
        revokedAt: expect.any(Date),
      });
    });
  });
});
