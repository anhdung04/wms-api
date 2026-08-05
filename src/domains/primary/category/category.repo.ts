import { DefEntityRepository } from "ape-nestjs-typeorm3-kit";
import { PrimaryRepo } from "../primary-base.repo";
import { CategoryEntity } from "./category.entity";

@DefEntityRepository(CategoryEntity)
export class CategoryRepo extends PrimaryRepo<CategoryEntity> {}
