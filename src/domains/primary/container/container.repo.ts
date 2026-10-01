import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "~/domains/primary/primary-base.repo";
import { ContainerEntity } from "./container.entity";

@DefEntityRepository(ContainerEntity)
export class ContainerRepo extends PrimaryRepo<ContainerEntity> {}
