export namespace NSInbound {
  export enum EInboundStatus {
    PLANNED = "PLANNED",
    RECEIVING = "RECEIVING",
    RECEIVED = "RECEIVED",
    PUTAWAY = "PUTAWAY",
    COMPLETED = "COMPLETED",
    CANCELLED = "CANCELLED",
  }

  export enum EPutawayTaskStatus {
    PENDING = "PENDING",
    COMPLETED = "COMPLETED",
    CANCELLED = "CANCELLED",
  }

  /** QC gate before putaway (M12). */
  export enum EQcStatus {
    PENDING = "PENDING",
    PASSED = "PASSED",
    FAILED = "FAILED",
    DAMAGED = "DAMAGED",
  }

  export enum EQcResult {
    PASS = "PASS",
    FAIL = "FAIL",
    DAMAGE = "DAMAGE",
  }
}
