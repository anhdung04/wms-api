import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { CarrierEntity } from "./carrier.entity";

@DefEntityRepository(CarrierEntity)
export class CarrierRepo extends PrimaryRepo<CarrierEntity> {}
