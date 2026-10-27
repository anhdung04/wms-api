import { Injectable } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { ILike } from "typeorm";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import { NSCatalog } from "~/common/enums";
import { CategoryRepo } from "~/domains/primary";
import { clientSessionContext } from "../client-session.context";
import { CreateCategoryDto, ListCategoryDto, UpdateCategoryDto } from "./dto";

@Injectable()
export class CategoryService {
  constructor(@InjectRepo(CategoryRepo) private readonly repo: CategoryRepo) {}

  private async assertParent(parentId: string | undefined) {
    if (!parentId) return;
    const tenantId = clientSessionContext.tenantId;
    const parent = await this.repo.findOne({ where: { id: parentId, tenantId } });
    if (!parent) throw new BusinessException("Parent category not found");
  }

  async list(params: ListCategoryDto) {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };
    if (params.status) where.status = params.status;
    if (params.search) where.name = ILike(`%${params.search}%`);
    if (params.parentId) where.parentId = params.parentId;

    return this.repo.findPagination(
      {
        where,
        relations: { parent: true },
        order: { createdDate: "DESC" },
      },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );
  }

  async detail(id: string) {
    const tenantId = clientSessionContext.tenantId;
    const row = await this.repo.findOne({ where: { id, tenantId } });
    if (!row) throw new BusinessException("Category not found");
    return row;
  }

  @Transactional()
  async create(data: CreateCategoryDto) {
    const tenantId = clientSessionContext.tenantId;
    await this.assertParent(data.parentId);
    const exists = await this.repo.findOne({
      where: { tenantId, code: data.code },
    });
    if (exists) throw new BusinessException("Category code already exists in tenant");

    return this.repo.save(
      this.repo.create({
        ...data,
        tenantId,
        status: data.status ?? NSCatalog.EStatus.ACTIVE,
      }),
    );
  }

  @Transactional()
  async update(id: string, data: UpdateCategoryDto) {
    const row = await this.detail(id);
    if (data.parentId !== undefined) await this.assertParent(data.parentId);
    if (data.code && data.code !== row.code) {
      const exists = await this.repo.findOne({
        where: { tenantId: row.tenantId, code: data.code },
      });
      if (exists) throw new BusinessException("Category code already exists in tenant");
    }
    Object.assign(row, data);
    return this.repo.save(row);
  }

  @Transactional()
  async active(id: string) {
    const row = await this.detail(id);
    row.status = NSCatalog.EStatus.ACTIVE;
    return this.repo.save(row);
  }

  @Transactional()
  async inActive(id: string) {
    const row = await this.detail(id);
    row.status = NSCatalog.EStatus.INACTIVE;
    return this.repo.save(row);
  }
}
