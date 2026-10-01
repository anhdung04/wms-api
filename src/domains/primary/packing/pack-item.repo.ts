import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { PackItemEntity } from "./pack-item.entity";

@DefEntityRepository(PackItemEntity)
export class PackItemRepo extends PrimaryRepo<PackItemEntity> {}
