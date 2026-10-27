import { Injectable } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import { NSCatalog } from "~/common/enums";
import {
  ProductPackagingRepo,
  ProductRepo,
  UomRepo,
} from "~/domains/primary";
import { clientSessionContext } from "../client-session.context";
import {
  CreateProductPackagingDto,
  ListProductPackagingDto,
  UpdateProductPackagingDto,
} from "./dto";

@Injectable()
export class ProductPackagingService {
  constructor(
    @InjectRepo(ProductPackagingRepo)
    private readonly packagingRepo: ProductPackagingRepo,
    @InjectRepo(ProductRepo) private readonly productRepo: ProductRepo,
    @InjectRepo(UomRepo) private readonly uomRepo: UomRepo,
  ) {}

  private async assertProduct(productId: string) {
    const tenantId = clientSessionContext.tenantId;
    const product = await this.productRepo.findOne({
      where: { id: productId, tenantId },
    });
    if (!product) throw new BusinessException("Product not found");
    return product;
  }

  private async assertUom(uomId: string) {
    const tenantId = clientSessionContext.tenantId;
    const uom = await this.uomRepo.findOne({ where: { id: uomId, tenantId } });
    if (!uom) throw new BusinessException("UOM not found");
    return uom;
  }

  async list(params: ListProductPackagingDto) {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };
    if (params.productId) where.productId = params.productId;
    if (params.status) where.status = params.status;

    return this.packagingRepo.findPagination(
      {
        where,
        relations: { product: true, uom: true },
        order: { createdDate: "DESC" },
      },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );
  }

  async detail(id: string) {
    const tenantId = clientSessionContext.tenantId;
    const row = await this.packagingRepo.findOne({
      where: { id, tenantId },
      relations: { product: true, uom: true },
    });
    if (!row) throw new BusinessException("Product packaging not found");
    return row;
  }

  @Transactional()
  async create(data: CreateProductPackagingDto) {
    const tenantId = clientSessionContext.tenantId;
    await this.assertProduct(data.productId);
    await this.assertUom(data.uomId);

    const exists = await this.packagingRepo.findOne({
      where: {
        tenantId,
        productId: data.productId,
        uomId: data.uomId,
      },
    });
    if (exists) {
      throw new BusinessException("Packaging UOM already exists for product");
    }

    return this.packagingRepo.save(
      this.packagingRepo.create({
        ...data,
        tenantId,
        status: data.status ?? NSCatalog.EStatus.ACTIVE,
      }),
    );
  }

  @Transactional()
  async update(id: string, data: UpdateProductPackagingDto) {
    const row = await this.detail(id);
    if (data.productId) await this.assertProduct(data.productId);
    if (data.uomId) await this.assertUom(data.uomId);

    const nextProductId = data.productId ?? row.productId;
    const nextUomId = data.uomId ?? row.uomId;
    if (nextProductId !== row.productId || nextUomId !== row.uomId) {
      const exists = await this.packagingRepo.findOne({
        where: {
          tenantId: row.tenantId,
          productId: nextProductId,
          uomId: nextUomId,
        },
      });
      if (exists && exists.id !== row.id) {
        throw new BusinessException("Packaging UOM already exists for product");
      }
    }

    Object.assign(row, data);
    return this.packagingRepo.save(row);
  }

  @Transactional()
  async active(id: string) {
    const row = await this.detail(id);
    row.status = NSCatalog.EStatus.ACTIVE;
    return this.packagingRepo.save(row);
  }

  @Transactional()
  async inActive(id: string) {
    const row = await this.detail(id);
    row.status = NSCatalog.EStatus.INACTIVE;
    return this.packagingRepo.save(row);
  }
}
