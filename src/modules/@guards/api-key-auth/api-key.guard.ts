import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import * as bcrypt from "bcrypt";
import { RequestContext } from "~/@core/context";
import { KEY_HEADER, KEY_SESSION_CONTEXT } from "~/common/constants";
import { NSApiKey } from "~/common/enums";
import { ApiKeyRepo } from "~/domains/primary";
import { API_KEY_SCOPES_KEY } from "./require-scopes.decorator";

export type ApiKeyRequestContext = {
  apiKeyId: string;
  tenantId: string;
  scopes: NSApiKey.EScope[];
  /** Empty or undefined = all warehouses for tenant */
  warehouseIds?: string[];
};

const RATE_LIMIT_MAX = 100;
const RATE_LIMIT_WINDOW_MS = 60_000;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectRepo(ApiKeyRepo) private readonly apiKeyRepo: ApiKeyRepo,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const rawHeader = req.headers[KEY_HEADER.API_KEY];
    const rawKey = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;

    if (!rawKey || typeof rawKey !== "string") {
      throw new UnauthorizedException("Missing X-Api-Key header");
    }

    const keyPrefix = rawKey.slice(0, 16);
    this.assertRateLimit(keyPrefix);

    const candidates = await this.apiKeyRepo.find({
      where: { keyPrefix, isActive: true },
    });

    let matched: (typeof candidates)[number] | null = null;
    for (const row of candidates) {
      const ok = await bcrypt.compare(rawKey, row.keyHash);
      if (ok) {
        matched = row;
        break;
      }
    }

    if (!matched) {
      throw new UnauthorizedException("Invalid API key");
    }

    if (matched.expiresAt && matched.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException("API key expired");
    }

    const requiredScopes =
      this.reflector.getAllAndOverride<NSApiKey.EScope[]>(API_KEY_SCOPES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    for (const scope of requiredScopes) {
      if (!matched.scopes?.includes(scope)) {
        throw new ForbiddenException(`Missing required scope: ${scope}`);
      }
    }

    RequestContext.setAttribute(KEY_SESSION_CONTEXT.TENANT, matched.tenantId);
    const scopedWarehouseIds =
      matched.warehouseIds?.filter((id) => id?.length) ?? [];
    RequestContext.setAttribute(
      KEY_SESSION_CONTEXT.API_KEY_WAREHOUSE_IDS,
      scopedWarehouseIds,
    );

    const apiContext: ApiKeyRequestContext = {
      apiKeyId: matched.id!,
      tenantId: matched.tenantId,
      scopes: matched.scopes,
      warehouseIds: scopedWarehouseIds.length ? scopedWarehouseIds : undefined,
    };
    req.apiKeyContext = apiContext;

    matched.lastUsedAt = new Date();
    void this.apiKeyRepo.save(matched).catch(() => undefined);

    return true;
  }

  private assertRateLimit(keyPrefix: string): void {
    const now = Date.now();
    const bucket = rateBuckets.get(keyPrefix);
    if (!bucket || bucket.resetAt <= now) {
      rateBuckets.set(keyPrefix, {
        count: 1,
        resetAt: now + RATE_LIMIT_WINDOW_MS,
      });
      return;
    }
    bucket.count += 1;
    if (bucket.count > RATE_LIMIT_MAX) {
      throw new HttpException(
        `Rate limit exceeded (${RATE_LIMIT_MAX}/min). Retry later.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
}
