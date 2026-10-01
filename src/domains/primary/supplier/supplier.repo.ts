import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { SupplierEntity } from "./supplier.entity";

@DefEntityRepository(SupplierEntity)
export class SupplierRepo extends PrimaryRepo<SupplierEntity> {}
