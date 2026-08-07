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
  }
}
