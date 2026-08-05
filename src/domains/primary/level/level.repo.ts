import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { LevelEntity } from "./level.entity";

@DefEntityRepository(LevelEntity)
export class LevelRepo extends PrimaryRepo<LevelEntity> {}
