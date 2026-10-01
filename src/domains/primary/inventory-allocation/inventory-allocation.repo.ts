import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { InventoryAllocationEntity } from "./inventory-allocation.entity";

@DefEntityRepository(InventoryAllocationEntity)
export class InventoryAllocationRepo extends PrimaryRepo<InventoryAllocationEntity> {}
