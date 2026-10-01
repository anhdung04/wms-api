import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { PutawayTaskEntity } from "./putaway-task.entity";

@DefEntityRepository(PutawayTaskEntity)
export class PutawayTaskRepo extends PrimaryRepo<PutawayTaskEntity> {}
