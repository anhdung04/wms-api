import { HttpStatus } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";
import { NSIdempotency } from "~/common/enums";
import { IdempotencyKeyRepo } from "~/domains/primary";
import { IdempotencyService } from "./idempotency.service";

describe("IdempotencyService", () => {
  let service: IdempotencyService;
  let repo: {
    findOne: jest.Mock;
    save: jest.Mock;
    create: jest.Mock;
    remove: jest.Mock;
  };

  beforeEach(async () => {
    repo = {
      findOne: jest.fn(),
      save: jest.fn(async (row) => ({ id: "idem-1", ...row })),
      create: jest.fn((row) => ({ ...row })),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IdempotencyService,
        { provide: IdempotencyKeyRepo, useValue: repo },
      ],
    }).compile();

    service = module.get(IdempotencyService);
  });

  it("claims a new key for first request", async () => {
    repo.findOne.mockResolvedValue(null);

    const result = await service.claim({
      tenantId: "tenant-1",
      idempotencyKey: "key-abc",
      method: "POST",
      path: "/outbound",
    });

    expect(result).toEqual({ action: "execute", recordId: "idem-1" });
    expect(repo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        status: NSIdempotency.EStatus.IN_PROGRESS,
      }),
    );
  });

  it("replays completed request with stored response", async () => {
    repo.findOne.mockResolvedValue({
      id: "idem-1",
      status: NSIdempotency.EStatus.COMPLETED,
      responseStatus: 201,
      responseBody: { id: "out-1" },
      expiresAt: new Date(Date.now() + 60_000),
    });

    const result = await service.claim({
      tenantId: "tenant-1",
      idempotencyKey: "key-abc",
      method: "POST",
      path: "/outbound",
    });

    expect(result).toEqual({
      action: "replay",
      statusCode: 201,
      body: { id: "out-1" },
    });
  });

  it("returns conflict when same key is in progress", async () => {
    repo.findOne.mockResolvedValue({
      id: "idem-1",
      status: NSIdempotency.EStatus.IN_PROGRESS,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const result = await service.claim({
      tenantId: "tenant-1",
      idempotencyKey: "key-abc",
      method: "POST",
      path: "/outbound",
    });

    expect(result).toEqual({ action: "conflict" });
  });

  it("persists completion payload", async () => {
    repo.findOne.mockResolvedValue({ id: "idem-1", status: NSIdempotency.EStatus.IN_PROGRESS });

    await service.complete("idem-1", HttpStatus.OK, { ok: true });

    expect(repo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        status: NSIdempotency.EStatus.COMPLETED,
        responseStatus: HttpStatus.OK,
        responseBody: { ok: true },
      }),
    );
  });
});
