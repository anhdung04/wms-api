export namespace NSOutbound {
  export enum EOutboundStatus {
    PENDING = "PENDING",
    ALLOCATED = "ALLOCATED",
    PICKED = "PICKED",
    PACKED = "PACKED",
    SHIPPED = "SHIPPED",
    COMPLETED = "COMPLETED",
    CANCELLED = "CANCELLED",
  }

  export enum EAllocationStatus {
    ALLOCATED = "ALLOCATED",
    PICKED = "PICKED",
    RELEASED = "RELEASED",
  }

  export enum EPickTaskStatus {
    PENDING = "PENDING",
    COMPLETED = "COMPLETED",
  }

  export enum EPackStatus {
    PENDING = "PENDING",
    COMPLETED = "COMPLETED",
  }
}
