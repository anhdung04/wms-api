import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { UomEntity } from "./uom.entity";

@DefEntityRepository(UomEntity)
export class UomRepo extends PrimaryRepo<UomEntity> {}
