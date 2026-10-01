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
    /** Staging stock stamped onto a ship container (M14). */
    PACK = "PACK",
  }
}

export namespace NSLpn {
  export enum EStatus {
    AVAILABLE = "AVAILABLE",
    STORED = "STORED",
    EMPTIED = "EMPTIED",
  }
}
