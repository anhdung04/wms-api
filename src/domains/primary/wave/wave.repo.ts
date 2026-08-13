import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "~/domains/primary/primary-base.repo";
import { WaveEntity } from "./wave.entity";

@DefEntityRepository(WaveEntity)
export class WaveRepo extends PrimaryRepo<WaveEntity> {}
