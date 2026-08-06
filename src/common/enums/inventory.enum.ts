export namespace NSInventory {
  export enum EStatus {
    GOOD = "GOOD",
    QA_HOLD = "QA_HOLD",
    DAMAGED = "DAMAGED",
  }

  export enum ETransactionType {
    ADJUSTMENT = "ADJUSTMENT",
    MOVEMENT = "MOVEMENT",
    HOLD = "HOLD",
    RELEASE = "RELEASE",
  }
}

export namespace NSLpn {
  export enum EStatus {
    AVAILABLE = "AVAILABLE",
    STORED = "STORED",
    EMPTIED = "EMPTIED",
  }
}
