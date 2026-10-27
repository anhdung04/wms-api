import { Inject, Injectable, Logger } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { ILike } from "typeorm";
import { Transactional } from "typeorm-transactional";
import * as ExcelJS from "exceljs";
import { BusinessException } from "~/@systems/exceptions";
import { NSCatalog } from "~/common/enums";
import { CategoryRepo, ProductEntity, ProductRepo, UomRepo } from "~/domains/primary";
import {
  ExcelStreamingExportService,
  PagedExportRunnerService,
  StorageContract,
} from "~/modules/@share";
import { clientSessionContext } from "../client-session.context";
import { CreateProductDto, ListProductDto, UpdateProductDto } from "./dto";

@Injectable()
export class ProductService {
  private readonly logger = new Logger(ProductService.name);

  constructor(
    @InjectRepo(ProductRepo) private readonly productRepo: ProductRepo,
    @InjectRepo(UomRepo) private readonly uomRepo: UomRepo,
    @InjectRepo(CategoryRepo) private readonly categoryRepo: CategoryRepo,
    @Inject(StorageContract) private readonly storageService: StorageContract,
    private readonly streamingExportService: ExcelStreamingExportService,
    private readonly pagedRunner: PagedExportRunnerService,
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
      {
        where,
        relations: { baseUom: true, category: true },
        order: { createdDate: "DESC" },
      },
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

  async exportExcel(params: ListProductDto): Promise<{ fileUrl: string }> {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };
    if (params.status) where.status = params.status;
    if (params.categoryId) where.categoryId = params.categoryId;
    if (params.search) where.name = ILike(`%${params.search}%`);

    const totalCount = await this.productRepo.count({ where } as any);
    const threshold = 500; // Ngưỡng chuyển sang streaming cho file lớn

    this.logger.log(
      `[exportExcel] totalCount=${totalCount}, threshold=${threshold}, mode=${totalCount > threshold ? "STREAMING" : "IN_MEMORY"}`,
    );

    const COLUMNS: Partial<ExcelJS.Column>[] = [
      { header: "STT", key: "STT", width: 8 },
      { header: "Mã sản phẩm (SKU)", key: "sku", width: 20 },
      { header: "Tên sản phẩm", key: "name", width: 30 },
      { header: "Danh mục", key: "categoryName", width: 20 },
      { header: "Đơn vị tính cơ sở", key: "uomName", width: 18 },
      { header: "Mã vạch (Barcode)", key: "barcode", width: 20 },
      { header: "Quản lý lô", key: "lotManagement", width: 15 },
      { header: "Quản lý HSD", key: "expiryManagement", width: 15 },
      { header: "Theo dõi Serial", key: "serialTracking", width: 15 },
      { header: "Điều kiện lưu trữ", key: "storageCondition", width: 20 },
      { header: "Mô tả", key: "description", width: 30 },
      { header: "Trạng thái", key: "status", width: 15 },
    ];

    const mapProductToRow = (product: ProductEntity, index: number) => ({
      STT: index + 1,
      sku: product.sku,
      name: product.name,
      categoryName: product.category?.name || "",
      uomName: product.baseUom?.name || product.baseUom?.abbreviation || "",
      barcode: product.barcode || "",
      lotManagement: product.lotManagement ? "Có" : "Không",
      expiryManagement: product.expiryManagement ? "Có" : "Không",
      serialTracking: product.serialTracking ? "Có" : "Không",
      storageCondition: product.storageCondition || "-",
      description: product.description || "",
      status: product.status,
    });

    const uploadName = `products/SanPham_${Date.now()}.xlsx`;

    // MODE 1: Streaming cho dữ liệu lớn (> threshold)
    if (totalCount > threshold) {
      this.logger.log(`[exportExcel] Starting streaming export — batchSize=500`);
      return this.streamingExportService.createAndUpload({
        sheetName: "Products",
        filePrefix: "products_export",
        uploadName,
        columns: COLUMNS,
        writer: async (worksheet) => {
          let globalIndex = 0;
          await this.pagedRunner.run<ProductEntity>({
            batchSize: 500,
            fetchPage: (pageIndex, pageSize) =>
              this.productRepo.find({
                where: where as any,
                relations: { category: true, baseUom: true },
                order: { createdDate: "DESC" },
                skip: (pageIndex - 1) * pageSize,
                take: pageSize,
              }),
            onPage: async (products) => {
              for (const product of products) {
                worksheet.addRow(mapProductToRow(product, globalIndex++)).commit();
              }
            },
          });
        },
      });
    }

    // MODE 2: In-memory cho dữ liệu nhỏ (<= threshold)
    this.logger.log(`[exportExcel] Starting in-memory export`);
    const products = await this.productRepo.find({
      where: where as any,
      relations: { category: true, baseUom: true },
      order: { createdDate: "DESC" },
    });

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Products");
    worksheet.columns = COLUMNS as ExcelJS.Column[];

    products.forEach((product, index) => {
      worksheet.addRow(mapProductToRow(product, index));
    });

    const buffer = (await workbook.xlsx.writeBuffer()) as unknown as Buffer;
    const { key } = await this.storageService.upload(buffer, uploadName);
    const signedUrl = await this.storageService.getSignedUrl(key, 300);

    return { fileUrl: signedUrl };
  }
}

