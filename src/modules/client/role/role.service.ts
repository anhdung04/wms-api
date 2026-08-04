import { Injectable } from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { ILike, In } from "typeorm";
import { Transactional } from "typeorm-transactional";
import { BusinessException } from "~/@systems/exceptions";
import { NSRole } from "~/common/enums";
import { PERMISSION_CODES, PermissionCode } from "~/common/enums/permission.config";
import { MemberRepo, RoleRepo } from "~/domains/primary";
import { clientSessionContext } from "../client-session.context";
import { CreateRoleDto, ListRoleDto, UpdateRoleDto } from "./dto";

@Injectable()
export class RoleService {
  constructor(
    @InjectRepo(RoleRepo) private readonly roleRepo: RoleRepo,
    @InjectRepo(MemberRepo) private readonly memberRepo: MemberRepo,
  ) {}

  async list(params: ListRoleDto) {
    const tenantId = clientSessionContext.tenantId;
    const where: Record<string, unknown> = { tenantId };

    if (params.status) where.status = params.status;

    const searchVal = params.search || params.name;
    if (searchVal) where.name = ILike(`%${searchVal}%`);

    return this.roleRepo.findPagination(
      {
        where,
        order: { createdDate: "DESC" },
      },
      {
        pageIndex: params.pageIndex,
        pageSize: params.pageSize,
      },
    );
  }

  listPermission() {
    return PERMISSION_CODES;
  }

  async detail(id: string) {
    const tenantId = clientSessionContext.tenantId;
    const role = await this.roleRepo.findOne({
      where: { id, tenantId },
      relations: { members: true },
    });
    if (!role) throw new BusinessException("Role not found");
    return role;
  }

  @Transactional()
  async create(data: CreateRoleDto) {
    const tenantId = clientSessionContext.tenantId;
    const role = this.roleRepo.create({
      ...data,
      tenantId,
      status: data.status ?? NSRole.EStatus.ACTIVE,
      permissionCodes: (data.permissionCodes || []) as PermissionCode[],
    });
    return this.roleRepo.save(role);
  }

  @Transactional()
  async update(id: string, data: UpdateRoleDto) {
    const { permissionCodes, memberIds, ...rest } = data;
    const role = await this.detail(id);

    if (permissionCodes !== undefined) {
      role.permissionCodes = permissionCodes as PermissionCode[];
    }

    if (memberIds !== undefined) {
      const tenantId = clientSessionContext.tenantId;
      const members = await this.memberRepo.find({
        where: { id: In(memberIds), tenantId },
      });
      if (members.length !== memberIds.length) {
        throw new BusinessException("One or more members not found");
      }
      role.members = members;
    }

    Object.assign(role, rest);
    return this.roleRepo.save(role);
  }

  @Transactional()
  async active(id: string) {
    const role = await this.detail(id);
    role.status = NSRole.EStatus.ACTIVE;
    return this.roleRepo.save(role);
  }

  @Transactional()
  async inActive(id: string) {
    const role = await this.detail(id);
    role.status = NSRole.EStatus.INACTIVE;
    return this.roleRepo.save(role);
  }
}
