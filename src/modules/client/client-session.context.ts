import { RequestContext } from "~/@core/context";
import { KEY_SESSION_CONTEXT } from "~/common/constants";
import { ClientSessionDto } from "./dto";

export class MemberSessionContext {
  get sessionData() {
    return RequestContext.getAttribute<ClientSessionDto>(
      KEY_SESSION_CONTEXT.CLIENT_SESSION,
    );
  }

  get accessToken() {
    return this.sessionData?.accessToken;
  }
  get memberId() {
    return this?.sessionData?.member?.id;
  }
}

export const memberSessionContext = new MemberSessionContext();
