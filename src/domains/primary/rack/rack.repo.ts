import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { RackEntity } from "./rack.entity";

@DefEntityRepository(RackEntity)
export class RackRepo extends PrimaryRepo<RackEntity> {}
