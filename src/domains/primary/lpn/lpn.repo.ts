import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { LpnEntity } from "./lpn.entity";

@DefEntityRepository(LpnEntity)
export class LpnRepo extends PrimaryRepo<LpnEntity> {}
