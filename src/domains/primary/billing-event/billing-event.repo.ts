import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { BillingEventEntity } from "./billing-event.entity";

@DefEntityRepository(BillingEventEntity)
export class BillingEventRepo extends PrimaryRepo<BillingEventEntity> {}
