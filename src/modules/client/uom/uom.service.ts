import { Injectable } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { ILike } from "typeorm";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import { NSCatalog } from "~/common/enums";
import { UomRepo } from "~/domains/primary";
import { clientSessionContext } from "../client-session.context";
import { CreateUomDto, ListUomDto, UpdateUomDto } from "./dto";

@Injectable()
export class UomService {
  constructor(@InjectRepo(UomRepo) private readonly repo: UomRepo) {}

  async list(params: ListUomDto) {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };
    if (params.status) where.status = params.status;
    if (params.search) where.name = ILike(`%${params.search}%`);

    return this.repo.findPagination(
      { where, order: { createdDate: "DESC" } },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );
  }

  async detail(id: string) {
    const tenantId = clientSessionContext.tenantId;
    const row = await this.repo.findOne({ where: { id, tenantId } });
    if (!row) throw new BusinessException("Uom not found");
    return row;
  }

  @Transactional()
  async create(data: CreateUomDto) {
    const tenantId = clientSessionContext.tenantId;
    const exists = await this.repo.findOne({
      where: { tenantId, abbreviation: data.abbreviation },
    });
    if (exists) throw new BusinessException("UOM abbreviation already exists in tenant");

    return this.repo.save(
      this.repo.create({
        ...data,
        tenantId,
        status: data.status ?? NSCatalog.EStatus.ACTIVE,
      }),
    );
  }

  @Transactional()
  async update(id: string, data: UpdateUomDto) {
    const row = await this.detail(id);
    if (data.abbreviation && data.abbreviation !== row.abbreviation) {
      const exists = await this.repo.findOne({
        where: { tenantId: row.tenantId, abbreviation: data.abbreviation },
      });
      if (exists) throw new BusinessException("UOM abbreviation already exists in tenant");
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
