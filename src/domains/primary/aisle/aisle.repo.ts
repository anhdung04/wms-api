import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { AisleEntity } from "./aisle.entity";

@DefEntityRepository(AisleEntity)
export class AisleRepo extends PrimaryRepo<AisleEntity> {}
