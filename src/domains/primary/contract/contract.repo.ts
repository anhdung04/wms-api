import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { ContractEntity } from "./contract.entity";

@DefEntityRepository(ContractEntity)
export class ContractRepo extends PrimaryRepo<ContractEntity> {}
