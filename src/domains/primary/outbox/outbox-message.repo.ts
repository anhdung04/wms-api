import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { OutboxMessageEntity } from "./outbox-message.entity";

@DefEntityRepository(OutboxMessageEntity)
export class OutboxMessageRepo extends PrimaryRepo<OutboxMessageEntity> {}
