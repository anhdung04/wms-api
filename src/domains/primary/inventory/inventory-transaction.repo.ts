import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { InventoryTransactionEntity } from "./inventory-transaction.entity";

@DefEntityRepository(InventoryTransactionEntity)
export class InventoryTransactionRepo extends PrimaryRepo<InventoryTransactionEntity> {}
