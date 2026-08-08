import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { Test, TestingModule } from "@nestjs/testing";
import * as bcrypt from "bcrypt";
import { NSApiKey } from "~/common/enums";
import { ApiKeyRepo } from "~/domains/primary";
import { ApiKeyGuard } from "./api-key.guard";
import { API_KEY_SCOPES_KEY } from "./require-scopes.decorator";

jest.mock("~/@core/context", () => ({
  RequestContext: {
    setAttribute: jest.fn(),
  },
}));

describe("ApiKeyGuard", () => {
  let guard: ApiKeyGuard;
  let apiKeyRepo: { find: jest.Mock; save: jest.Mock };
  let reflector: { getAllAndOverride: jest.Mock };

  const rawKey = "wms_live_abcdef0123456789";
  const keyPrefix = rawKey.slice(0, 16);

  beforeEach(async () => {
    apiKeyRepo = {
      find: jest.fn(),
      save: jest.fn().mockResolvedValue(undefined),
    };
    reflector = {
      getAllAndOverride: jest.fn().mockReturnValue([NSApiKey.EScope.INBOUND_READ]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ApiKeyGuard,
        { provide: ApiKeyRepo, useValue: apiKeyRepo },
        { provide: Reflector, useValue: reflector },
      ],
    }).compile();

    guard = module.get(ApiKeyGuard);
  });

  function mockContext(headers: Record<string, string>) {
    const req: Record<string, unknown> = { headers };
    return {
      switchToHttp: () => ({ getRequest: () => req }),
      getHandler: () => ({}),
      getClass: () => ({}),
      req,
    } as any;
  }

  it("rejects missing API key", async () => {
    await expect(guard.canActivate(mockContext({}))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it("rejects when required scope is missing (403)", async () => {
    const hash = await bcrypt.hash(rawKey, 4);
    apiKeyRepo.find.mockResolvedValue([
      {
        id: "key-1",
        tenantId: "tenant-1",
        keyPrefix,
        keyHash: hash,
        scopes: [NSApiKey.EScope.INVENTORY_READ],
        isActive: true,
        expiresAt: null,
      },
    ]);
    reflector.getAllAndOverride.mockReturnValue([
      NSApiKey.EScope.INBOUND_WRITE,
    ]);

    await expect(
      guard.canActivate(mockContext({ "x-api-key": rawKey })),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("accepts valid key with required scope", async () => {
    const hash = await bcrypt.hash(rawKey, 4);
    apiKeyRepo.find.mockResolvedValue([
      {
        id: "key-1",
        tenantId: "tenant-1",
        keyPrefix,
        keyHash: hash,
        scopes: [NSApiKey.EScope.INBOUND_READ],
        isActive: true,
        expiresAt: null,
      },
    ]);
    reflector.getAllAndOverride.mockReturnValue([
      NSApiKey.EScope.INBOUND_READ,
    ]);

    const ctx = mockContext({ "x-api-key": rawKey });
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(ctx.req.apiKeyContext).toEqual(
      expect.objectContaining({
        tenantId: "tenant-1",
        scopes: [NSApiKey.EScope.INBOUND_READ],
      }),
    );
    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(
      API_KEY_SCOPES_KEY,
      expect.any(Array),
    );
  });
});
