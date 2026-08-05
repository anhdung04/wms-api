import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { CustomerEntity } from "./customer.entity";

@DefEntityRepository(CustomerEntity)
export class CustomerRepo extends PrimaryRepo<CustomerEntity> {}
