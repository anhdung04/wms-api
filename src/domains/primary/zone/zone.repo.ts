import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { ZoneEntity } from "./zone.entity";

@DefEntityRepository(ZoneEntity)
export class ZoneRepo extends PrimaryRepo<ZoneEntity> {}
