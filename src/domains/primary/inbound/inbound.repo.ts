import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { InboundEntity } from "./inbound.entity";

@DefEntityRepository(InboundEntity)
export class InboundRepo extends PrimaryRepo<InboundEntity> {}
