import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { HandoverSessionEntity } from "./handover-session.entity";

@DefEntityRepository(HandoverSessionEntity)
export class HandoverSessionRepo extends PrimaryRepo<HandoverSessionEntity> {}
