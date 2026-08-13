export namespace NSOutbound {
  export enum EOutboundStatus {
    PENDING = "PENDING",
    ALLOCATED = "ALLOCATED",
    PARTIALLY_ALLOCATED = "PARTIALLY_ALLOCATED",
    BACKORDER = "BACKORDER",
    PICKED = "PICKED",
    PACKED = "PACKED",
    SHIPPED = "SHIPPED",
    COMPLETED = "COMPLETED",
    CANCELLED = "CANCELLED",
  }

  export enum EAllocationStatus {
    ALLOCATED = "ALLOCATED",
    PICKED = "PICKED",
    SHIPPED = "SHIPPED",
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

  /** Ship unit created at pack (M14). */
  export enum EContainerStatus {
    ACTIVE = "ACTIVE",
    SHIPPED = "SHIPPED",
    CANCELLED = "CANCELLED",
  }

  /** Short-pick shortfall handling (M15). */
  export enum EShortPickAction {
    REALLOCATE = "REALLOCATE",
    BACKORDER = "BACKORDER",
  }

  /** Pick wave lifecycle (M16). */
  export enum EWaveStatus {
    CREATED = "CREATED",
    RELEASED = "RELEASED",
    COMPLETED = "COMPLETED",
    CANCELLED = "CANCELLED",
  }
}
