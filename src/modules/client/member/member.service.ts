import { Injectable } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { ILike, In } from "typeorm";
import { Transactional } from "typeorm-transactional";
import securityHelper from "~/@core/helpers/security.helper";
import { BusinessException } from "~/@systems/exceptions";
import { NSMember } from "~/common/enums";
import { MemberRepo, RoleRepo } from "~/domains/primary";
import { clientSessionContext } from "../client-session.context";
import { CreateMemberDto, ListMemberDto } from "./dto";

@Injectable()
export class MemberService {
  constructor(
    @InjectRepo(MemberRepo) private readonly memberRepo: MemberRepo,
    @InjectRepo(RoleRepo) private readonly roleRepo: RoleRepo,
  ) {}

  async list(params: ListMemberDto) {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };
    if (params.status) where.status = params.status;
    if (params.search) where.username = ILike(`%${params.search}%`);

    const result = await this.memberRepo.findPagination(
      {
        where,
        relations: { roles: true },
        order: { createdDate: "DESC" },
      },
      { pageIndex: params.pageIndex, pageSize: params.pageSize },
    );

    return {
      ...result,
      data: result.data.map((m) => {
        const { password, ...rest } = m;
        return rest;
      }),
    };
  }

  @Transactional()
  async create(dto: CreateMemberDto) {
    const tenantId = clientSessionContext.tenantId;
    const existing = await this.memberRepo.findOne({
      where: { username: dto.username, tenantId },
    });
    if (existing) {
      throw new BusinessException("Username already exists in this tenant");
    }

    let roles = [];
    if (dto.roleIds?.length) {
      roles = await this.roleRepo.find({
        where: { id: In(dto.roleIds), tenantId },
      });
      if (roles.length !== dto.roleIds.length) {
        throw new BusinessException("One or more roles not found");
      }
    }

    const passwordHash = await securityHelper.hash(dto.password);
    const member = this.memberRepo.create({
      username: dto.username,
      password: passwordHash,
      fullName: dto.fullName,
      tenantId,
      type: dto.type ?? NSMember.EType.TENANT_USER,
      status: NSMember.EStatus.ACTIVE,
      roles,
    });

    const saved = await this.memberRepo.save(member);
    const { password, ...rest } = saved;
    return rest;
  }
}
