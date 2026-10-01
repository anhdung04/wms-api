export namespace NSBilling {
  export enum EContractStatus {
    ACTIVE = "ACTIVE",
    INACTIVE = "INACTIVE",
  }

  export enum EBillingEventType {
    STORAGE_SNAPSHOT = "STORAGE_SNAPSHOT",
    INBOUND_RECEIVED = "INBOUND_RECEIVED",
    OUTBOUND_SHIPPED = "OUTBOUND_SHIPPED",
  }

  export enum EInvoiceStatus {
    DRAFT = "DRAFT",
    ISSUED = "ISSUED",
    PAID = "PAID",
    CANCELLED = "CANCELLED",
  }
}
