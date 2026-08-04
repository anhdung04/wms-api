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
