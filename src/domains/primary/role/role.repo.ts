import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { RoleEntity } from "./role.entity";

@DefEntityRepository(RoleEntity)
export class RoleRepo extends PrimaryRepo<RoleEntity> {}
