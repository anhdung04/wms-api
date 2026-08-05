import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { LocationEntity } from "./location.entity";

@DefEntityRepository(LocationEntity)
export class LocationRepo extends PrimaryRepo<LocationEntity> {}
