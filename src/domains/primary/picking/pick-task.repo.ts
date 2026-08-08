import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { PickTaskEntity } from "./pick-task.entity";

@DefEntityRepository(PickTaskEntity)
export class PickTaskRepo extends PrimaryRepo<PickTaskEntity> {}
