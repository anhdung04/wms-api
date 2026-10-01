import { Test, TestingModule } from "@nestjs/testing";
import { RequestContext } from "~/@core/context";
import { BusinessException } from "~/@systems/exceptions";
import { KEY_SESSION_CONTEXT } from "~/common/constants";
import {
  CustomerRepo,
  InboundItemRepo,
  InboundRepo,
  InventoryRepo,
  OutboundItemRepo,
  OutboundRepo,
  ProductRepo,
  SupplierRepo,
  UomRepo,
  WarehouseRepo,
} from "~/domains/primary";
import { PartnerService } from "./partner.service";

jest.mock("typeorm-transactional", () => ({
  Transactional: () => () => undefined,
}));
jest.mock("../client/client-session.context", () => ({
  clientSessionContext: { tenantId: "tenant-1" },
}));

describe("PartnerService warehouse scope", () => {
  let service: PartnerService;
  let warehouseRepo: { findOne: jest.Mock; find: jest.Mock };
  let inventoryRepo: { findPagination: jest.Mock };

  beforeEach(async () => {
    warehouseRepo = {
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
    };
    inventoryRepo = { findPagination: jest.fn().mockResolvedValue({ data: [] }) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PartnerService,
        { provide: InboundRepo, useValue: { findOne: jest.fn(), save: jest.fn(), create: jest.fn() } },
        { provide: InboundItemRepo, useValue: { save: jest.fn(), create: jest.fn() } },
        { provide: OutboundRepo, useValue: { findOne: jest.fn() } },
        { provide: OutboundItemRepo, useValue: {} },
        { provide: InventoryRepo, useValue: inventoryRepo },
        { provide: WarehouseRepo, useValue: warehouseRepo },
        { provide: ProductRepo, useValue: { findOne: jest.fn() } },
        { provide: UomRepo, useValue: { findOne: jest.fn() } },
        { provide: SupplierRepo, useValue: { findOne: jest.fn() } },
        { provide: CustomerRepo, useValue: { findOne: jest.fn() } },
      ],
    }).compile();

    service = module.get(PartnerService);
    jest.spyOn(RequestContext, "getAttribute").mockReturnValue(["wh-allowed"]);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("rejects inventory list without warehouseId when key is scoped", async () => {
    await expect(
      service.listInventory({ pageIndex: 1, pageSize: 20 }),
    ).rejects.toBeInstanceOf(BusinessException);
  });

  it("rejects warehouse outside API key scope", async () => {
    warehouseRepo.findOne.mockResolvedValue({
      id: "wh-other",
      tenantId: "tenant-1",
    });

    await expect(
      service.listInventory({
        warehouseId: "wh-other",
        pageIndex: 1,
        pageSize: 20,
      }),
    ).rejects.toBeInstanceOf(BusinessException);
  });

  it("lists inventory for allowed warehouse", async () => {
    warehouseRepo.findOne.mockResolvedValue({
      id: "wh-allowed",
      tenantId: "tenant-1",
    });

    await service.listInventory({
      warehouseId: "wh-allowed",
      pageIndex: 1,
      pageSize: 20,
    });

    expect(inventoryRepo.findPagination).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ warehouseId: "wh-allowed" }),
      }),
      expect.any(Object),
    );
    expect(RequestContext.getAttribute).toHaveBeenCalledWith(
      KEY_SESSION_CONTEXT.API_KEY_WAREHOUSE_IDS,
    );
  });
});
