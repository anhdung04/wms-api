import { Test, TestingModule } from "@nestjs/testing";
import { BusinessException } from "~/@systems/exceptions";
import { NSNumbering } from "~/common/enums";
import { NumberingConfigRepo } from "~/domains/primary";
import { NumberingConfigService } from "./numbering-config.service";

jest.mock("typeorm-transactional", () => ({
  Transactional: () => () => undefined,
}));

jest.mock("../client-session.context", () => ({
  clientSessionContext: {
    tenantId: "tenant-1",
  },
}));

describe("NumberingConfigService", () => {
  let service: NumberingConfigService;
  let repo: Record<string, jest.Mock>;
  let qb: { where: jest.Mock; andWhere: jest.Mock; getOne: jest.Mock };

  beforeEach(async () => {
    qb = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(null),
    };
    repo = {
      findOne: jest.fn(),
      findPagination: jest.fn(),
      save: jest.fn(async (row) => row),
      create: jest.fn((row) => ({ ...row })),
      createQueryBuilder: jest.fn(() => qb),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NumberingConfigService,
        { provide: NumberingConfigRepo, useValue: repo },
      ],
    }).compile();

    service = module.get(NumberingConfigService);
  });

  describe("nextReference", () => {
    it("increments and formats padded number", async () => {
      qb.getOne.mockResolvedValue({
        id: "cfg-1",
        prefix: "INB-",
        padLength: 4,
        currentValue: 7,
        isActive: true,
      });

      const ref = await service.nextReference(NSNumbering.EEntityType.INBOUND);

      expect(ref).toBe("INB-0008");
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ currentValue: 8 }),
      );
    });

    it("throws when no active config", async () => {
      repo.findOne.mockResolvedValue(null);
      qb.getOne.mockResolvedValue(null);

      await expect(
        service.nextReference(NSNumbering.EEntityType.OUTBOUND),
      ).rejects.toBeInstanceOf(BusinessException);
    });
  });
});
