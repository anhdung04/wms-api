import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { NumberingConfigEntity } from "./numbering-config.entity";

@DefEntityRepository(NumberingConfigEntity)
export class NumberingConfigRepo extends PrimaryRepo<NumberingConfigEntity> {}
