import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { HandoverDetailEntity } from "./handover-detail.entity";

@DefEntityRepository(HandoverDetailEntity)
export class HandoverDetailRepo extends PrimaryRepo<HandoverDetailEntity> {}
