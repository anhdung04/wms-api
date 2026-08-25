import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { CycleCountSessionEntity } from "./cycle-count-session.entity";

@DefEntityRepository(CycleCountSessionEntity)
export class CycleCountSessionRepo extends PrimaryRepo<CycleCountSessionEntity> {}
