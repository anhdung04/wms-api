import * as ExcelJS from "exceljs";
import { Readable } from "stream";
import { BusinessException } from "~/@systems/exceptions";
import { ConflictStrategy } from "../../dto/confirm-import.dto";
import { ProductImportService } from "./product-import.service";
import { ProductImportValidator } from "./product-import.validator";
import {
  ImportPreviewResult,
  ImportRefData,
} from "./types/product-import.types";

jest.mock("typeorm-transactional", () => ({
  Transactional: () => () => undefined,
}));

jest.mock("~/modules/client/client-session.context", () => ({
  clientSessionContext: {
    tenantId: "tenant-001",
    hasWarehouseScope: false,
    warehouseIds: [],
  },
}));

describe("ProductImport Framework", () => {
  let validator: ProductImportValidator;
  let service: ProductImportService;
  let categoryRepo: any;
  let uomRepo: any;
  let productRepo: any;

  beforeEach(() => {
    validator = new ProductImportValidator();

    categoryRepo = {
      find: jest.fn().mockResolvedValue([
        { id: "cat-1", code: "ELECTRONICS", name: "Điện tử" },
      ]),
    };

    uomRepo = {
      find: jest.fn().mockResolvedValue([
        { id: "uom-1", abbreviation: "CAI", name: "Cái" },
      ]),
    };

    productRepo = {
      find: jest.fn().mockResolvedValue([
        { id: "prod-1", sku: "EXISTING-01", barcode: "111111" },
      ]),
      saves: jest.fn().mockResolvedValue([]),
      update: jest.fn().mockResolvedValue({}),
    };

    service = new ProductImportService(
      categoryRepo,
      uomRepo,
      productRepo,
      validator,
    );
  });

  describe("ProductImportValidator", () => {
    const createMockWorkbook = (headers: string[], rowsData: any[][]) => {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Products");
      ws.addRow(["Title"]);
      ws.addRow(["Note"]);
      ws.addRow(headers);
      for (const row of rowsData) {
        ws.addRow(row);
      }
      return wb;
    };

    it("should throw error if file is missing required columns", () => {
      const wb = createMockWorkbook(["sku", "name"], []);
      expect(() => validator.validateFileStructure(wb)).toThrow(
        BusinessException,
      );
    });

    it("should validate rows, detecting invalid UoM and required fields", () => {
      const headers = [
        "sku",
        "name",
        "category_code",
        "base_uom_abbreviation",
        "barcode",
        "lot_management",
        "expiry_management",
        "serial_tracking",
        "storage_condition",
        "description",
      ];

      const rowsData = [
        // Row 4: Valid new product
        ["NEW-01", "Sản phẩm mới", "ELECTRONICS", "CAI", "893001", "FALSE", "FALSE", "FALSE", "", ""],
        // Row 5: Missing name, invalid UoM
        ["NEW-02", "", "ELECTRONICS", "INVALID_UOM", "893002", "FALSE", "FALSE", "FALSE", "", ""],
        // Row 6: Existing SKU (should be marked action: update)
        ["EXISTING-01", "Sản phẩm cập nhật", "ELECTRONICS", "CAI", "111111", "TRUE", "FALSE", "FALSE", "", ""],
      ];

      const wb = createMockWorkbook(headers, rowsData);
      const ws = validator.validateFileStructure(wb);

      const refData: ImportRefData = {
        categoryCodeSet: new Set(["ELECTRONICS"]),
        categoryCodeToId: new Map([["ELECTRONICS", "cat-1"]]),
        uomAbbreviationSet: new Set(["CAI"]),
        uomAbbreviationToId: new Map([["CAI", "uom-1"]]),
        existingProductSkuSet: new Set(["EXISTING-01"]),
        existingProductSkuToId: new Map([["EXISTING-01", "prod-1"]]),
        existingProductBarcodeSet: new Set(["111111"]),
      };

      const result = validator.validateRows(ws, refData);

      expect(result.summary.total).toBe(3);
      expect(result.summary.willCreate).toBe(1);
      expect(result.summary.willUpdate).toBe(1);
      expect(result.summary.errors).toBe(1);

      const invalidRow = result.rows.find((r) => r.rowIndex === 5);
      expect(invalidRow?.status).toBe("error");
      expect(invalidRow?.errors.some((e) => e.field === "name")).toBe(true);
      expect(invalidRow?.errors.some((e) => e.field === "base_uom_abbreviation")).toBe(true);

      const updateRow = result.rows.find((r) => r.rowIndex === 6);
      expect(updateRow?.status).toBe("valid");
      expect(updateRow?.action).toBe("update");
    });
  });

  describe("ProductImportService", () => {
    it("generateTemplate should create valid excel buffer with Products sheet", async () => {
      const buffer = await service.generateTemplate();
      expect(buffer).toBeDefined();

      const wb = new ExcelJS.Workbook();
      await wb.xlsx.read(Readable.from(buffer));
      expect(wb.getWorksheet("Products")).toBeDefined();
      expect(wb.getWorksheet("Danh mục tham chiếu")).toBeDefined();
    });

    it("confirmImport should insert new products and skip or overwrite updates", async () => {
      const mockPreviewResult: ImportPreviewResult = {
        summary: { total: 2, willCreate: 1, willUpdate: 1, errors: 0 },
        rows: [
          {
            rowIndex: 4,
            status: "valid",
            action: "create",
            data: {
              sku: "PROD-NEW",
              name: "SP Mới",
              base_uom_abbreviation: "CAI",
              category_code: "ELECTRONICS",
            },
            errors: [],
          },
          {
            rowIndex: 5,
            status: "valid",
            action: "update",
            data: {
              sku: "EXISTING-01",
              name: "SP Cập nhật",
              base_uom_abbreviation: "CAI",
            },
            errors: [],
          },
        ],
      };

      jest.spyOn(validator, "validateFileStructure").mockReturnValue({} as any);
      jest.spyOn(validator, "validateRows").mockReturnValue(mockPreviewResult);
      jest.spyOn(service as any, "parseWorkbook").mockResolvedValue(new ExcelJS.Workbook());

      // Test with ConflictStrategy.SKIP
      const skipRes = await service.confirmImport(Buffer.from(""), {
        conflictStrategy: ConflictStrategy.SKIP,
        importValidOnly: true,
      });

      expect(skipRes.imported).toBe(1);
      expect(skipRes.skipped).toBe(1);
      expect(productRepo.saves).toHaveBeenCalled();

      // Test with ConflictStrategy.OVERWRITE
      const overwriteRes = await service.confirmImport(Buffer.from(""), {
        conflictStrategy: ConflictStrategy.OVERWRITE,
        importValidOnly: true,
      });

      expect(overwriteRes.imported).toBe(2);
      expect(productRepo.update).toHaveBeenCalledWith("prod-1", expect.any(Object));
    });
  });
});
