import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { OutboundItemEntity } from "./outbound-item.entity";

@DefEntityRepository(OutboundItemEntity)
export class OutboundItemRepo extends PrimaryRepo<OutboundItemEntity> {}
