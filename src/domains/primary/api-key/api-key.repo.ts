import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { ApiKeyEntity } from "./api-key.entity";

@DefEntityRepository(ApiKeyEntity)
export class ApiKeyRepo extends PrimaryRepo<ApiKeyEntity> {}
