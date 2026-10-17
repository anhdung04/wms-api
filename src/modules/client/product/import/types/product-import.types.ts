export type ImportRowStatus = "valid" | "error";
export type ImportRowAction = "create" | "update";

export interface ImportRowError {
  field: string;
  value: unknown;
  message: string;
}

export interface ImportRowResult {
  rowIndex: number;
  status: ImportRowStatus;
  action?: ImportRowAction;
  data: Partial<ImportProductRow>;
  errors: ImportRowError[];
}

export interface ImportPreviewResult {
  summary: {
    total: number;
    willCreate: number;
    willUpdate: number;
    errors: number;
  };
  rows: ImportRowResult[];
}

export interface ImportProductRow {
  sku: string;
  name: string;
  category_code?: string;
  base_uom_abbreviation: string;
  barcode?: string;
  lot_management?: unknown;
  expiry_management?: unknown;
  serial_tracking?: unknown;
  storage_condition?: string;
  description?: string;
}

export interface ImportRefData {
  categoryCodeSet: Set<string>;
  categoryCodeToId: Map<string, string>;
  uomAbbreviationSet: Set<string>;
  uomAbbreviationToId: Map<string, string>;
  existingProductSkuSet: Set<string>;
  existingProductSkuToId: Map<string, string>;
  existingProductBarcodeSet: Set<string>;
}

export const PRODUCT_IMPORT_COLUMNS = [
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
] as const;

export const REQUIRED_COLUMNS: Array<keyof ImportProductRow> = [
  "sku",
  "name",
  "base_uom_abbreviation",
];

export const BOOLEAN_COLUMNS: Array<keyof ImportProductRow> = [
  "lot_management",
  "expiry_management",
  "serial_tracking",
];
