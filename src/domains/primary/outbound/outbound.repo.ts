import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { OutboundEntity } from "./outbound.entity";

@DefEntityRepository(OutboundEntity)
export class OutboundRepo extends PrimaryRepo<OutboundEntity> {}
