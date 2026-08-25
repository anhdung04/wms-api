export namespace NSApiKey {
  export enum EScope {
    INBOUND_READ = "inbound:read",
    INBOUND_WRITE = "inbound:write",
    OUTBOUND_READ = "outbound:read",
    OUTBOUND_WRITE = "outbound:write",
    INVENTORY_READ = "inventory:read",
  }
}

export namespace NSWebhook {
  export enum EEvent {
    INBOUND_RECEIVED = "inbound.received",
    OUTBOUND_SHIPPED = "outbound.shipped",
  }

  export enum EDeliveryStatus {
    PENDING = "PENDING",
    SUCCESS = "SUCCESS",
    FAILED = "FAILED",
  }
}

export namespace NSIdempotency {
  export enum EStatus {
    IN_PROGRESS = "IN_PROGRESS",
    COMPLETED = "COMPLETED",
    FAILED = "FAILED",
  }
}
