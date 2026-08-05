import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { WarehouseEntity } from "./warehouse.entity";

@DefEntityRepository(WarehouseEntity)
export class WarehouseRepo extends PrimaryRepo<WarehouseEntity> {}
