import { Injectable, Logger } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import * as ExcelJS from "exceljs";
import { Readable } from "stream";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import { NSCatalog } from "~/common/enums";
import { CategoryRepo, ProductRepo, UomRepo } from "~/domains/primary";
import { ProductEntity } from "~/domains/primary/product/product.entity";
import { clientSessionContext } from "~/modules/client/client-session.context";
import {
  ConfirmImportDto,
  ConflictStrategy,
} from "~/modules/client/dto/confirm-import.dto";
import { ProductImportValidator } from "./product-import.validator";
import {
  ImportPreviewResult,
  ImportProductRow,
  ImportRefData,
} from "./types/product-import.types";

@Injectable()
export class ProductImportService {
  private readonly logger = new Logger(ProductImportService.name);

  constructor(
    @InjectRepo(CategoryRepo) private readonly categoryRepo: CategoryRepo,
    @InjectRepo(UomRepo) private readonly uomRepo: UomRepo,
    @InjectRepo(ProductRepo) private readonly productRepo: ProductRepo,
    private readonly validator: ProductImportValidator,
  ) {}

  // ─── 1. Template generation ──────────────────────────────

  async generateTemplate(): Promise<Buffer> {
    const tenantId = clientSessionContext.tenantId;
    const [categories, units] = await Promise.all([
      this.categoryRepo.find({
        where: { tenantId } as any,
        select: { code: true, name: true },
      }),
      this.uomRepo.find({
        where: { tenantId } as any,
        select: { abbreviation: true, name: true },
      }),
    ]);

    const wb = new ExcelJS.Workbook();
    this.buildProductSheet(wb, {
      categoryCodes: categories.map((c) => c.code),
      unitAbbrs: units.map((u) => u.abbreviation),
    });
    this.buildReferenceSheet(wb, { categories, units });

    return (await wb.xlsx.writeBuffer()) as unknown as Buffer;
  }

  // ─── 2. Preview import (Validate in-memory, no DB write) ─

  async previewImport(fileBuffer: Buffer): Promise<ImportPreviewResult> {
    const wb = await this.parseWorkbook(fileBuffer);
    const ws = this.validator.validateFileStructure(wb);
    const refData = await this.fetchRefData();
    return this.validator.validateRows(ws, refData);
  }

  // ─── 3. Confirm import (Transactional save) ─────────────

  @Transactional()
  async confirmImport(
    fileBuffer: Buffer,
    dto: ConfirmImportDto,
  ): Promise<{ imported: number; skipped: number; errors: number }> {
    const wb = await this.parseWorkbook(fileBuffer);
    const ws = this.validator.validateFileStructure(wb);
    const refData = await this.fetchRefData();
    const preview = this.validator.validateRows(ws, refData);

    if (!dto.importValidOnly && preview.summary.errors > 0) {
      throw new BusinessException(
        `Import bị hủy: Có ${preview.summary.errors} dòng dữ liệu không hợp lệ. Vui lòng sửa file hoặc chọn "Chỉ nhập dòng hợp lệ".`,
      );
    }

    const validRows = preview.rows.filter((r) => r.status === "valid");
    const toCreate = validRows.filter((r) => r.action === "create");
    const toUpdate = validRows.filter((r) => r.action === "update");

    let imported = 0;
    let skipped = 0;

    // INSERT (create)
    if (toCreate.length > 0) {
      const entities = toCreate.map((r) => this.mapToEntity(r.data, refData));
      await this.bulkInsert(entities);
      imported += toCreate.length;
    }

    // UPDATE (overwrites existing SKU when conflictStrategy is OVERWRITE)
    if (dto.conflictStrategy === ConflictStrategy.OVERWRITE && toUpdate.length > 0) {
      for (const row of toUpdate) {
        if (!row.data.sku) continue;
        const existingId = refData.existingProductSkuToId.get(row.data.sku);
        if (existingId) {
          const entityData = this.mapToEntity(row.data, refData);
          await this.productRepo.update(existingId, entityData);
          imported++;
        }
      }
    } else {
      skipped += toUpdate.length;
    }

    this.logger.log(
      `[confirmImport] imported=${imported}, skipped=${skipped}, errors=${preview.summary.errors}`,
    );

    return { imported, skipped, errors: preview.summary.errors };
  }

  // ─── Private helpers ─────────────────────────────────────

  private async fetchRefData(): Promise<ImportRefData> {
    const tenantId = clientSessionContext.tenantId;
    const [categories, units, existingProducts] = await Promise.all([
      this.categoryRepo.find({
        where: { tenantId } as any,
        select: { id: true, code: true },
      }),
      this.uomRepo.find({
        where: { tenantId } as any,
        select: { id: true, abbreviation: true },
      }),
      this.productRepo.find({
        where: { tenantId } as any,
        select: { id: true, sku: true, barcode: true },
      }),
    ]);

    return {
      categoryCodeSet: new Set(categories.map((c) => c.code)),
      categoryCodeToId: new Map(categories.map((c) => [c.code, c.id])),
      uomAbbreviationSet: new Set(units.map((u) => u.abbreviation)),
      uomAbbreviationToId: new Map(units.map((u) => [u.abbreviation, u.id])),
      existingProductSkuSet: new Set(existingProducts.map((p) => p.sku)),
      existingProductSkuToId: new Map(existingProducts.map((p) => [p.sku, p.id])),
      existingProductBarcodeSet: new Set(
        existingProducts.filter((p) => p.barcode).map((p) => p.barcode as string),
      ),
    };
  }

  private async parseWorkbook(fileBuffer: Buffer): Promise<ExcelJS.Workbook> {
    const wb = new ExcelJS.Workbook();
    try {
      await wb.xlsx.read(Readable.from(fileBuffer));
    } catch {
      throw new BusinessException(
        "File không hợp lệ hoặc bị hỏng. Vui lòng tải lên file định dạng .xlsx.",
      );
    }
    return wb;
  }

  private mapToEntity(
    data: Partial<ImportProductRow>,
    refData: ImportRefData,
  ): Partial<ProductEntity> {
    const tenantId = clientSessionContext.tenantId;
    const parseBool = (v: unknown): boolean => {
      if (typeof v === "boolean") return v;
      if (!v) return false;
      const s = String(v).toUpperCase().trim();
      return s === "TRUE" || s === "1" || s === "YES" || s === "CÓ";
    };

    return {
      tenantId,
      sku: data.sku!,
      name: data.name!,
      status: NSCatalog.EStatus.ACTIVE,
      baseUomId: refData.uomAbbreviationToId.get(data.base_uom_abbreviation!)!,
      categoryId: data.category_code
        ? refData.categoryCodeToId.get(data.category_code) ?? null
        : null,
      barcode: data.barcode || undefined,
      lotManagement: parseBool(data.lot_management),
      expiryManagement: parseBool(data.expiry_management),
      serialTracking: parseBool(data.serial_tracking),
      storageCondition: data.storage_condition || undefined,
      description: data.description || undefined,
    };
  }

  private async bulkInsert(entities: Partial<ProductEntity>[]): Promise<void> {
    const CHUNK_SIZE = 100;
    for (let i = 0; i < entities.length; i += CHUNK_SIZE) {
      const chunk = entities.slice(i, i + CHUNK_SIZE);
      await this.productRepo.saves(chunk as any);
    }
  }

  // ─── Excel Template Builder ──────────────────────────────

  private buildProductSheet(
    wb: ExcelJS.Workbook,
    ref: { categoryCodes: string[]; unitAbbrs: string[] },
  ): void {
    const ws = wb.addWorksheet("Products", {
      views: [{ state: "frozen", ySplit: 3 }],
    });

    const COLUMNS = [
      { key: "sku", header: "sku\n(Mã SKU) *", width: 20 },
      { key: "name", header: "name\n(Tên sản phẩm) *", width: 32 },
      { key: "category_code", header: "category_code\n(Mã danh mục)", width: 22 },
      { key: "base_uom_abbreviation", header: "base_uom_abbreviation\n(ĐVT cơ sở) *", width: 24 },
      { key: "barcode", header: "barcode\n(Mã vạch)", width: 22 },
      { key: "lot_management", header: "lot_management\n(Quản lý lô)", width: 18 },
      { key: "expiry_management", header: "expiry_management\n(Quản lý HSD)", width: 18 },
      { key: "serial_tracking", header: "serial_tracking\n(Theo dõi Serial)", width: 18 },
      { key: "storage_condition", header: "storage_condition\n(Điều kiện lưu trữ)", width: 26 },
      { key: "description", header: "description\n(Mô tả sản phẩm)", width: 32 },
    ];

    ws.columns = COLUMNS.map((c) => ({ key: c.key, width: c.width }));

    // Row 1 — Banner
    ws.mergeCells("A1:J1");
    const titleCell = ws.getCell("A1");
    titleCell.value =
      "WMS — File mẫu Nhập Sản phẩm | Dữ liệu bắt đầu từ dòng 4 | Các cột có dấu * là bắt buộc";
    titleCell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 12 };
    titleCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1890FF" },
    };
    titleCell.alignment = { vertical: "middle", horizontal: "center" };
    ws.getRow(1).height = 30;

    // Row 2 — Ghi chú định dạng
    ws.mergeCells("A2:J2");
    const noteCell = ws.getCell("A2");
    noteCell.value =
      "Lưu ý: Không đổi tên sheet 'Products'. Giá trị boolean nhận: TRUE/FALSE. Xem danh mục và ĐVT hợp lệ tại sheet 'Danh mục tham chiếu'.";
    noteCell.font = { italic: true, size: 10, color: { argb: "FF595959" } };
    noteCell.alignment = { vertical: "middle", horizontal: "center" };
    ws.getRow(2).height = 22;

    // Row 3 — Header kỹ thuật
    const headerRow = ws.getRow(3);
    headerRow.height = 36;
    headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
    headerRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF096DD9" },
    };
    headerRow.alignment = {
      vertical: "middle",
      horizontal: "center",
      wrapText: true,
    };

    // Dòng mẫu ở Row 4
    const sampleRow = ws.addRow({
      sku: "SKU-SAMPLE-01",
      name: "Sản phẩm mẫu 01",
      category_code: ref.categoryCodes[0] || "",
      base_uom_abbreviation: ref.unitAbbrs[0] || "CAI",
      barcode: "893000000001",
      lot_management: "FALSE",
      expiry_management: "FALSE",
      serial_tracking: "FALSE",
      storage_condition: "Nhiệt độ phòng (Khô ráo)",
      description: "Mô tả sản phẩm mẫu",
    });
    sampleRow.font = { italic: true, color: { argb: "FF8C8C8C" } };
  }

  private buildReferenceSheet(
    wb: ExcelJS.Workbook,
    data: {
      categories: { code: string; name: string }[];
      units: { abbreviation: string; name: string }[];
    },
  ): void {
    const ws = wb.addWorksheet("Danh mục tham chiếu");

    ws.columns = [
      { key: "catCode", header: "Mã Danh mục", width: 20 },
      { key: "catName", header: "Tên Danh mục", width: 30 },
      { key: "blank", header: "", width: 5 },
      { key: "uomAbbr", header: "Ký hiệu ĐVT", width: 18 },
      { key: "uomName", header: "Tên Đơn vị tính", width: 25 },
    ];

    const maxRows = Math.max(data.categories.length, data.units.length);
    for (let i = 0; i < maxRows; i++) {
      ws.addRow({
        catCode: data.categories[i]?.code || "",
        catName: data.categories[i]?.name || "",
        blank: "",
        uomAbbr: data.units[i]?.abbreviation || "",
        uomName: data.units[i]?.name || "",
      });
    }

    const header = ws.getRow(1);
    header.height = 26;
    header.font = { bold: true, color: { argb: "FFFFFFFF" } };
    header.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF262626" },
    };
  }
}
