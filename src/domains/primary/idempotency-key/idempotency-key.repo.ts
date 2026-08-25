import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { IdempotencyKeyEntity } from "./idempotency-key.entity";

@DefEntityRepository(IdempotencyKeyEntity)
export class IdempotencyKeyRepo extends PrimaryRepo<IdempotencyKeyEntity> {}
