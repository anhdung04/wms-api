import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { ProductEntity } from "./product.entity";

@DefEntityRepository(ProductEntity)
export class ProductRepo extends PrimaryRepo<ProductEntity> {}
