import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { PackEntity } from "./pack.entity";

@DefEntityRepository(PackEntity)
export class PackRepo extends PrimaryRepo<PackEntity> {}
