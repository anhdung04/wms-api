import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { InventoryEntity } from "./inventory.entity";

@DefEntityRepository(InventoryEntity)
export class InventoryRepo extends PrimaryRepo<InventoryEntity> {}
