export namespace NSPermissionConfig {
  export const PERMISSION_CODES = {
    SETTING_ROLE: {
      VIEW: "SETTING_ROLE.VIEW",
      CREATE: "SETTING_ROLE.CREATE",
      UPDATE: "SETTING_ROLE.UPDATE",
    },
    SETTING_MEMBER: {
      VIEW: "SETTING_MEMBER.VIEW",
      CREATE: "SETTING_MEMBER.CREATE",
      UPDATE: "SETTING_MEMBER.UPDATE",
    },
    SETTING_WAREHOUSE: {
      VIEW: "SETTING_WAREHOUSE.VIEW",
      CREATE: "SETTING_WAREHOUSE.CREATE",
      UPDATE: "SETTING_WAREHOUSE.UPDATE",
    },
    SETTING_PRODUCT: {
      VIEW: "SETTING_PRODUCT.VIEW",
      CREATE: "SETTING_PRODUCT.CREATE",
      UPDATE: "SETTING_PRODUCT.UPDATE",
    },
    SETTING_PRODUCT_PACKAGING: {
      VIEW: "SETTING_PRODUCT_PACKAGING.VIEW",
      CREATE: "SETTING_PRODUCT_PACKAGING.CREATE",
      UPDATE: "SETTING_PRODUCT_PACKAGING.UPDATE",
    },
    SETTING_UOM: {
      VIEW: "SETTING_UOM.VIEW",
      CREATE: "SETTING_UOM.CREATE",
      UPDATE: "SETTING_UOM.UPDATE",
    },
    SETTING_CATEGORY: {
      VIEW: "SETTING_CATEGORY.VIEW",
      CREATE: "SETTING_CATEGORY.CREATE",
      UPDATE: "SETTING_CATEGORY.UPDATE",
    },
    SETTING_SUPPLIER: {
      VIEW: "SETTING_SUPPLIER.VIEW",
      CREATE: "SETTING_SUPPLIER.CREATE",
      UPDATE: "SETTING_SUPPLIER.UPDATE",
    },
    SETTING_CUSTOMER: {
      VIEW: "SETTING_CUSTOMER.VIEW",
      CREATE: "SETTING_CUSTOMER.CREATE",
      UPDATE: "SETTING_CUSTOMER.UPDATE",
    },
    SETTING_CARRIER: {
      VIEW: "SETTING_CARRIER.VIEW",
      CREATE: "SETTING_CARRIER.CREATE",
      UPDATE: "SETTING_CARRIER.UPDATE",
    },
    INVENTORY: {
      VIEW: "INVENTORY.VIEW",
      ADJUST: "INVENTORY.ADJUST",
      MOVE: "INVENTORY.MOVE",
      HOLD: "INVENTORY.HOLD",
    },
    SETTING_LPN: {
      VIEW: "SETTING_LPN.VIEW",
      CREATE: "SETTING_LPN.CREATE",
      UPDATE: "SETTING_LPN.UPDATE",
    },
  } as const;
}

export const PERMISSION_CODES = NSPermissionConfig.PERMISSION_CODES;

type Values<T> = T[keyof T];
type DeepValues<T> = Values<{ [K in keyof T]: Values<T[K]> }>;
export type PermissionCode = DeepValues<typeof PERMISSION_CODES>;
export type ParentRoleCode = keyof typeof PERMISSION_CODES;

/** Flat list of all permission code strings (seed / admin role). */
export function allPermissionCodes(): PermissionCode[] {
  return Object.values(PERMISSION_CODES).flatMap((group) =>
    Object.values(group),
  ) as PermissionCode[];
}
