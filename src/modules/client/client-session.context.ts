import { RequestContext } from "~/@core/context";
import { KEY_SESSION_CONTEXT } from "~/common/constants";
import { NSMember } from "~/common/enums";
import { ClientSessionDto } from "./member-auth/dto";

export class ClientSessionContext {
  get sessionData() {
    return RequestContext.getAttribute<ClientSessionDto>(
      KEY_SESSION_CONTEXT.CLIENT_SESSION,
    );
  }

  get accessToken() {
    return this.sessionData?.accessToken;
  }

  get memberId() {
    return this.sessionData?.member?.id;
  }

  get tenantId() {
    const fromSession = this.sessionData?.member?.tenantId;
    if (fromSession) return fromSession;
    return RequestContext.getAttribute<string>(KEY_SESSION_CONTEXT.TENANT);
  }

  get userName() {
    return this.sessionData?.member?.username;
  }

  get fullName() {
    return this.sessionData?.member?.fullName;
  }

  get type() {
    return this.sessionData?.member?.type;
  }

  get warehouseIds(): string[] {
    return (
      this.sessionData?.member?.warehouseMembers?.map((wm) => wm.warehouseId) ??
      []
    );
  }

  get hasWarehouseScope(): boolean {
    return this.type === NSMember.EType.TENANT_USER;
  }
}

export const clientSessionContext = new ClientSessionContext();

/** @deprecated use clientSessionContext */
export const memberSessionContext = clientSessionContext;
