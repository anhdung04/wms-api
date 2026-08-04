import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { BusinessException } from "~/@systems/exceptions";
import { NSMember, NSRole } from "~/common/enums";
import { PermissionCode } from "~/common/enums/permission.config";
import { MemberRepo } from "~/domains/primary";
import { clientSessionContext } from "~/modules/client/client-session.context";
import { REQUIRED_PERMISSIONS_KEY } from "./require-permissions.decorator";

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectRepo(MemberRepo) private readonly memberRepo: MemberRepo,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.get<PermissionCode[]>(
      REQUIRED_PERMISSIONS_KEY,
      context.getHandler(),
    );
    if (!requiredPermissions?.length) return true;

    const { memberId } = clientSessionContext;
    if (!memberId) {
      throw new BusinessException(
        "Không tìm thấy thông tin người dùng trong context.",
      );
    }

    const member = await this.memberRepo
      .createQueryBuilder("m")
      .leftJoinAndSelect("m.roles", "r", "r.status = :activeStatus", {
        activeStatus: NSRole.EStatus.ACTIVE,
      })
      .where("m.id = :memberId", { memberId })
      .getOne();

    if (member?.type === NSMember.EType.TENANT_MASTER) return true;

    if (!member?.roles?.length) {
      throw new ForbiddenException("Bạn chưa được gán vai trò nào.");
    }

    const uniquePermissions = Array.from(
      new Set(
        member.roles.flatMap(
          (r) => (r.permissionCodes || []) as PermissionCode[],
        ),
      ),
    );

    const hasAllRequired = requiredPermissions.every((perm) =>
      uniquePermissions.includes(perm),
    );
    if (!hasAllRequired) {
      throw new ForbiddenException(
        "Bạn không có đủ quyền hạn để thực hiện hành động này.",
      );
    }

    return true;
  }
}
