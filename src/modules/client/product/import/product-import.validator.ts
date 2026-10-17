import { Injectable } from "@nestjs/common";
import * as ExcelJS from "exceljs";
import { BusinessException } from "~/@systems/exceptions";
import {
  BOOLEAN_COLUMNS,
  ImportPreviewResult,
  ImportProductRow,
  ImportRefData,
  ImportRowError,
  ImportRowResult,
  PRODUCT_IMPORT_COLUMNS,
  REQUIRED_COLUMNS,
} from "./types/product-import.types";

const SHEET_NAME = "Products";

@Injectable()
export class ProductImportValidator {
  /**
   * Kiểm tra cấu trúc file trước khi parse data.
   */
  validateFileStructure(workbook: ExcelJS.Workbook): ExcelJS.Worksheet {
    const ws = workbook.getWorksheet(SHEET_NAME) || workbook.worksheets[0];
    if (!ws) {
      throw new BusinessException(
        `Không tìm thấy sheet "${SHEET_NAME}". Vui lòng dùng đúng file template.`,
      );
    }

    // Header ở row 3 (row 1=tiêu đề hướng dẫn, row 2=chú thích, row 3=tên cột kỹ thuật)
    const headerRow = ws.getRow(3);
    const actualHeaders: string[] = [];
    headerRow.eachCell({ includeEmpty: true }, (cell) => {
      const raw = cell.value?.toString() ?? "";
      actualHeaders.push(raw.split("\n")[0].trim().toLowerCase());
    });

    const missingColumns = PRODUCT_IMPORT_COLUMNS.filter(
      (col) => !actualHeaders.includes(col.toLowerCase()),
    );
    if (missingColumns.length > 0) {
      throw new BusinessException(
        `File Excel thiếu các cột bắt buộc: ${missingColumns.join(", ")}. Vui lòng tải template chuẩn từ hệ thống.`,
      );
    }

    return ws;
  }

  /**
   * Validate toàn bộ rows trong worksheet bằng in-memory refData (không query DB từng row).
   */
  validateRows(
    ws: ExcelJS.Worksheet,
    refData: ImportRefData,
  ): ImportPreviewResult {
    const rows: ImportRowResult[] = [];
    const seenSkusInFile = new Set<string>();
    const seenBarcodesInFile = new Set<string>();

    // Dữ liệu bắt đầu từ row 4
    ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      if (rowNumber <= 3) return;

      const raw = this.extractRowData(row);
      if (this.isEmptyRow(raw)) return;

      const errors: ImportRowError[] = [];

      // 1. Validate required fields
      this.validateRequired(raw, errors);

      // 2. Validate boolean fields
      this.validateBooleans(raw, errors);

      // 3. Foreign key check
      this.validateForeignKeys(raw, refData, errors);

      // 4. Duplicate checks within file
      if (raw.sku) {
        if (seenSkusInFile.has(raw.sku)) {
          errors.push({
            field: "sku",
            value: raw.sku,
            message: `Mã SKU '${raw.sku}' bị trùng lặp trong file tải lên.`,
          });
        } else {
          seenSkusInFile.add(raw.sku);
        }
      }

      if (raw.barcode) {
        if (seenBarcodesInFile.has(raw.barcode)) {
          errors.push({
            field: "barcode",
            value: raw.barcode,
            message: `Mã vạch (Barcode) '${raw.barcode}' bị trùng lặp trong file tải lên.`,
          });
        } else {
          seenBarcodesInFile.add(raw.barcode);
        }
      }

      // 5. Xác định Action: create hoặc update
      const action =
        raw.sku && refData.existingProductSkuSet.has(raw.sku)
          ? "update"
          : "create";

      const status = errors.length > 0 ? "error" : "valid";

      rows.push({
        rowIndex: rowNumber,
        status,
        action,
        data: raw,
        errors,
      });
    });

    const summary = {
      total: rows.length,
      willCreate: rows.filter((r) => r.status === "valid" && r.action === "create").length,
      willUpdate: rows.filter((r) => r.status === "valid" && r.action === "update").length,
      errors: rows.filter((r) => r.status === "error").length,
    };

    return { summary, rows };
  }

  // ─── Private validation methods ────────────────────────────

  private extractRowData(row: ExcelJS.Row): Partial<ImportProductRow> {
    const getVal = (colIdx: number): string => {
      const val = row.getCell(colIdx).value;
      if (val === null || val === undefined) return "";
      if (typeof val === "object") {
        if ("richText" in val) {
          return (val as any).richText.map((t: any) => t.text).join("").trim();
        }
        if ("text" in val) {
          return String((val as any).text).trim();
        }
      }
      return String(val).trim();
    };

    return {
      sku: getVal(1),
      name: getVal(2),
      category_code: getVal(3) || undefined,
      base_uom_abbreviation: getVal(4),
      barcode: getVal(5) || undefined,
      lot_management: getVal(6),
      expiry_management: getVal(7),
      serial_tracking: getVal(8),
      storage_condition: getVal(9) || undefined,
      description: getVal(10) || undefined,
    };
  }

  private isEmptyRow(raw: Partial<ImportProductRow>): boolean {
    return Object.values(raw).every((v) => !v || String(v).trim() === "");
  }

  private validateRequired(
    raw: Partial<ImportProductRow>,
    errors: ImportRowError[],
  ): void {
    for (const col of REQUIRED_COLUMNS) {
      const val = raw[col];
      if (!val || String(val).trim() === "") {
        errors.push({
          field: col,
          value: val,
          message: `Trường '${col}' là bắt buộc, không được để trống.`,
        });
      }
    }
  }

  private validateBooleans(
    raw: Partial<ImportProductRow>,
    errors: ImportRowError[],
  ): void {
    const validBooleans = new Set(["TRUE", "FALSE", "1", "0", "YES", "NO", "CÓ", "KHÔNG", ""]);
    for (const col of BOOLEAN_COLUMNS) {
      const val = raw[col];
      if (val !== undefined && val !== null && val !== "") {
        const normalized = String(val).toUpperCase().trim();
        if (!validBooleans.has(normalized)) {
          errors.push({
            field: col,
            value: val,
            message: `Trường '${col}' phải là giá trị boolean (TRUE hoặc FALSE).`,
          });
        }
      }
    }
  }

  private validateForeignKeys(
    raw: Partial<ImportProductRow>,
    refData: ImportRefData,
    errors: ImportRowError[],
  ): void {
    if (raw.category_code && !refData.categoryCodeSet.has(raw.category_code)) {
      errors.push({
        field: "category_code",
        value: raw.category_code,
        message: `Mã danh mục '${raw.category_code}' không tồn tại trong hệ thống.`,
      });
    }

    if (
      raw.base_uom_abbreviation &&
      !refData.uomAbbreviationSet.has(raw.base_uom_abbreviation)
    ) {
      errors.push({
        field: "base_uom_abbreviation",
        value: raw.base_uom_abbreviation,
        message: `Đơn vị tính cơ sở '${raw.base_uom_abbreviation}' không tồn tại trong hệ thống.`,
      });
    }
  }
}
