import { In } from "typeorm";
import { BusinessException } from "~/@systems/exceptions";
import { clientSessionContext } from "../client-session.context";

function intersectAllowedIds(existing: unknown, allowed: string[]): string[] {
  if (typeof existing === "string") {
    return allowed.filter((id) => id === existing);
  }

  if (Array.isArray(existing)) {
    return allowed.filter((id) => existing.includes(id));
  }

  const operatorValue = (existing as { value?: unknown } | undefined)?.value;
  if (Array.isArray(operatorValue)) {
    return allowed.filter((id) => operatorValue.includes(id));
  }

  return [];
}

export function assertWarehouseAccess(warehouseId: string): void {
  const ctx = clientSessionContext;
  if (!ctx.hasWarehouseScope) return; // TENANT_MASTER: BỎ QUA.

  if (!warehouseId || !ctx.warehouseIds.includes(warehouseId)) {
    throw new BusinessException("Bạn không có quyền truy cập kho này");
  }
}

export function applyWarehouseScopeToWhere(
  where: Record<string, any>,
  field: string = "warehouseId",
): void {
  const ctx = clientSessionContext;
  if (!ctx.hasWarehouseScope) return;

  const allowed = ctx.warehouseIds;

  if (allowed.length === 0) {
    where[field] = null;
    return;
  }

  const existing = where[field];
  if (existing) {
    const intersection = intersectAllowedIds(existing, allowed);
    where[field] =
      intersection.length > 0
        ? intersection.length === 1
          ? intersection[0]
          : In(intersection)
        : null;
  } else {
    where[field] = In(allowed);
  }
}

export function buildRelationWarehouseFilter():
  | Record<string, any>
  | undefined {
  const ctx = clientSessionContext;
  if (!ctx.hasWarehouseScope) return undefined;

  const allowed = ctx.warehouseIds;
  if (allowed.length === 0) return { id: null };

  return { warehouseId: In(allowed) };
}

/** Apply warehouse ACL to a QueryBuilder (read reports / dashboard). */
export function applyWarehouseScopeToQueryBuilder(
  qb: { andWhere: (sql: string, params?: Record<string, unknown>) => unknown },
  alias: string,
  field: string = "warehouseId",
): void {
  const ctx = clientSessionContext;
  if (!ctx.hasWarehouseScope) return;

  const allowed = ctx.warehouseIds;
  if (allowed.length === 0) {
    qb.andWhere("1 = 0");
    return;
  }

  qb.andWhere(`${alias}.${field} IN (:...scopedWarehouseIds)`, {
    scopedWarehouseIds: allowed,
  });
}
