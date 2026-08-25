/** Default over-receive tolerance above planned qty (percent). */
export const INBOUND_OVER_RECEIVE_TOLERANCE_PERCENT = 10;

export function maxReceivableQuantity(plannedQuantity: number): number {
  if (plannedQuantity <= 0) return 0;
  const extra = Math.ceil(
    (plannedQuantity * INBOUND_OVER_RECEIVE_TOLERANCE_PERCENT) / 100,
  );
  return plannedQuantity + extra;
}
