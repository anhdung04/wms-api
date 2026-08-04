import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { WarehouseMemberEntity } from "./warehouse-member.entity";

@DefEntityRepository(WarehouseMemberEntity)
export class WarehouseMemberRepo extends PrimaryRepo<WarehouseMemberEntity> {}
