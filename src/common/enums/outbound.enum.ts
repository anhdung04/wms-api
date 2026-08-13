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
    SHORT_PICKED = "SHORT_PICKED",
  }

  export enum EPackStatus {
    PENDING = "PENDING",
    COMPLETED = "COMPLETED",
  }

  /** Soft-reserve ordering when allocating STORAGE stock (M13). */
  export enum EAllocationLogic {
    FIFO = "FIFO",
    FEFO = "FEFO",
  }

  export enum EShipmentStatus {
    CREATED = "CREATED",
    DISPATCHED = "DISPATCHED",
    DELIVERED = "DELIVERED",
    CANCELLED = "CANCELLED",
  }

  export enum EHandoverStatus {
    IN_PROGRESS = "IN_PROGRESS",
    COMPLETED = "COMPLETED",
    CANCELLED = "CANCELLED",
  }
}
