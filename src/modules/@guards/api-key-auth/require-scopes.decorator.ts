import { SetMetadata } from "@nestjs/common";
import { NSApiKey } from "~/common/enums";

export const API_KEY_SCOPES_KEY = "api_key_scopes";

export const RequireScopes = (...scopes: NSApiKey.EScope[]) =>
  SetMetadata(API_KEY_SCOPES_KEY, scopes);
