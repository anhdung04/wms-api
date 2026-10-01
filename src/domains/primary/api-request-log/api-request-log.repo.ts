import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { ApiRequestLogEntity } from "./api-request-log.entity";

@DefEntityRepository(ApiRequestLogEntity)
export class ApiRequestLogRepo extends PrimaryRepo<ApiRequestLogEntity> {}
