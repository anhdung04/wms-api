import { Injectable } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { ILike } from "typeorm";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import { NSCatalog } from "~/common/enums";
import { CategoryRepo, ProductRepo, UomRepo } from "~/domains/primary";
import { clientSessionContext } from "../client-session.context";
import { CreateProductDto, ListProductDto, UpdateProductDto } from "./dto";

@Injectable()
export class ProductService {
  constructor(
    @InjectRepo(ProductRepo) private readonly productRepo: ProductRepo,
    @InjectRepo(UomRepo) private readonly uomRepo: UomRepo,
    @InjectRepo(CategoryRepo) private readonly categoryRepo: CategoryRepo,
  ) {}

  private async assertBaseUom(baseUomId: string) {
    const tenantId = clientSessionContext.tenantId;
    const uom = await this.uomRepo.findOne({ where: { id: baseUomId, tenantId } });
    if (!uom) throw new BusinessException("Base UOM not found");
    return uom;
  }

  private async assertCategory(categoryId?: string | null) {
    if (!categoryId) return;
    const tenantId = clientSessionContext.tenantId;
    const category = await this.categoryRepo.findOne({
      where: { id: categoryId, tenantId },
    });
    if (!category) throw new BusinessException("Category not found");
  }

  async list(params: ListProductDto) {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };
    if (params.status) where.status = params.status;
    if (params.categoryId) where.categoryId = params.categoryId;
    if (params.search) where.name = ILike(`%${params.search}%`);

    return this.productRepo.findPagination(
      { where, order: { createdDate: "DESC" } },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );
  }

  async detail(id: string) {
    const tenantId = clientSessionContext.tenantId;
    const product = await this.productRepo.findOne({
      where: { id, tenantId },
      relations: { baseUom: true, category: true, packaging: true },
    });
    if (!product) throw new BusinessException("Product not found");
    return product;
  }

  @Transactional()
  async create(data: CreateProductDto) {
    const tenantId = clientSessionContext.tenantId;
    await this.assertBaseUom(data.baseUomId);
    await this.assertCategory(data.categoryId);

    const exists = await this.productRepo.findOne({
      where: { tenantId, sku: data.sku },
    });
    if (exists) throw new BusinessException("SKU already exists in tenant");

    return this.productRepo.save(
      this.productRepo.create({
        ...data,
        tenantId,
        lotManagement: data.lotManagement ?? false,
        expiryManagement: data.expiryManagement ?? false,
        serialTracking: data.serialTracking ?? false,
        status: data.status ?? NSCatalog.EStatus.ACTIVE,
      }),
    );
  }

  @Transactional()
  async update(id: string, data: UpdateProductDto) {
    const product = await this.detail(id);
    if (data.baseUomId) await this.assertBaseUom(data.baseUomId);
    if (data.categoryId !== undefined) await this.assertCategory(data.categoryId);

    if (data.sku && data.sku !== product.sku) {
      const exists = await this.productRepo.findOne({
        where: { tenantId: product.tenantId, sku: data.sku },
      });
      if (exists) throw new BusinessException("SKU already exists in tenant");
    }

    Object.assign(product, data);
    return this.productRepo.save(product);
  }

  @Transactional()
  async active(id: string) {
    const product = await this.detail(id);
    product.status = NSCatalog.EStatus.ACTIVE;
    return this.productRepo.save(product);
  }

  @Transactional()
  async inActive(id: string) {
    const product = await this.detail(id);
    product.status = NSCatalog.EStatus.INACTIVE;
    return this.productRepo.save(product);
  }
}
