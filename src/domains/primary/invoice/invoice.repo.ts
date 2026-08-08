import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { InvoiceEntity } from "./invoice.entity";

@DefEntityRepository(InvoiceEntity)
export class InvoiceRepo extends PrimaryRepo<InvoiceEntity> {}
