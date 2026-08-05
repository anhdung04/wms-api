import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { ProductPackagingEntity } from "./product-packaging.entity";

@DefEntityRepository(ProductPackagingEntity)
export class ProductPackagingRepo extends PrimaryRepo<ProductPackagingEntity> {}
