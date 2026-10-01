import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { PaymentEntity } from "./payment.entity";

@DefEntityRepository(PaymentEntity)
export class PaymentRepo extends PrimaryRepo<PaymentEntity> {}
