import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { CycleCountDetailEntity } from "./cycle-count-detail.entity";

@DefEntityRepository(CycleCountDetailEntity)
export class CycleCountDetailRepo extends PrimaryRepo<CycleCountDetailEntity> {}
