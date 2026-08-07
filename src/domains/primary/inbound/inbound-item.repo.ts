import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { InboundItemEntity } from "./inbound-item.entity";

@DefEntityRepository(InboundItemEntity)
export class InboundItemRepo extends PrimaryRepo<InboundItemEntity> {}
