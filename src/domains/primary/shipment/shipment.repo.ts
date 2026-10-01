import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { ShipmentEntity } from "./shipment.entity";

@DefEntityRepository(ShipmentEntity)
export class ShipmentRepo extends PrimaryRepo<ShipmentEntity> {}
