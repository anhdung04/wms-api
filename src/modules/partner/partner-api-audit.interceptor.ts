import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from "@nestjs/common";
import { InjectRepo } from "ape-nestjs-typeorm3-kit";
import { Observable } from "rxjs";
import { tap } from "rxjs/operators";
import { ApiRequestLogRepo } from "~/domains/primary";
import type { ApiKeyRequestContext } from "../@guards/api-key-auth";

const MAX_BODY_CHARS = 4096;

@Injectable()
export class PartnerApiAuditInterceptor implements NestInterceptor {
  constructor(
    @InjectRepo(ApiRequestLogRepo)
    private readonly apiRequestLogRepo: ApiRequestLogRepo,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== "http") {
      return next.handle();
    }

    const startedAt = Date.now();
    const request = context.switchToHttp().getRequest();
    const response = context.switchToHttp().getResponse();
    const apiContext = request.apiKeyContext as ApiKeyRequestContext | undefined;

    if (!apiContext?.apiKeyId || !apiContext.tenantId) {
      return next.handle();
    }

    const method = String(request.method ?? "GET").toUpperCase();
    const path = normalizePath(request);
    const requestBody = truncateBody(sanitizeBody(request.body));

    return next.handle().pipe(
      tap({
        next: (body) => {
          void this.persistLog({
            apiContext,
            method,
            path,
            statusCode: response.statusCode ?? 200,
            durationMs: Date.now() - startedAt,
            requestBody,
            responseBody: truncateBody(sanitizeBody(body)),
            clientIp: extractClientIp(request),
            userAgent: headerString(request.headers["user-agent"]),
          });
        },
        error: (error) => {
          const statusCode =
            typeof error?.status === "number" ? error.status : 500;
          void this.persistLog({
            apiContext,
            method,
            path,
            statusCode,
            durationMs: Date.now() - startedAt,
            requestBody,
            responseBody: truncateBody({
              message: error?.message ?? "Internal error",
              statusCode,
            }),
            clientIp: extractClientIp(request),
            userAgent: headerString(request.headers["user-agent"]),
          });
        },
      }),
    );
  }

  private async persistLog(params: {
    apiContext: ApiKeyRequestContext;
    method: string;
    path: string;
    statusCode: number;
    durationMs: number;
    requestBody?: Record<string, unknown> | null;
    responseBody?: Record<string, unknown> | null;
    clientIp?: string | null;
    userAgent?: string | null;
  }) {
    try {
      await this.apiRequestLogRepo.save(
        this.apiRequestLogRepo.create({
          tenantId: params.apiContext.tenantId,
          apiKeyId: params.apiContext.apiKeyId,
          method: params.method,
          path: params.path,
          statusCode: params.statusCode,
          durationMs: params.durationMs,
          requestBody: params.requestBody ?? null,
          responseBody: params.responseBody ?? null,
          clientIp: params.clientIp ?? null,
          userAgent: params.userAgent ?? null,
        }),
      );
    } catch {
      // Audit must not break partner API responses.
    }
  }
}

function normalizePath(request: {
  route?: { path?: string };
  path?: string;
  url?: string;
}): string {
  if (request.route?.path) return String(request.route.path);
  const url = request.url ?? request.path ?? "/";
  return url.split("?")[0] || "/";
}

function headerString(value: string | string[] | undefined): string | null {
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value;
}

function extractClientIp(request: {
  ip?: string;
  headers?: Record<string, string | string[] | undefined>;
}): string | null {
  const forwarded = request.headers?.["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length) {
    return forwarded.split(",")[0]?.trim() ?? null;
  }
  return request.ip ?? null;
}

function sanitizeBody(body: unknown): Record<string, unknown> | null {
  if (body == null) return null;
  if (typeof body !== "object") {
    return { value: String(body) };
  }
  if (Array.isArray(body)) {
    return { items: body.slice(0, 20) };
  }

  const record = { ...(body as Record<string, unknown>) };
  for (const key of Object.keys(record)) {
    if (/password|secret|token|authorization|api[_-]?key/i.test(key)) {
      record[key] = "[redacted]";
    }
  }
  return record;
}

function truncateBody(
  body: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  if (!body) return null;
  const serialized = JSON.stringify(body);
  if (serialized.length <= MAX_BODY_CHARS) return body;
  return {
    truncated: true,
    preview: serialized.slice(0, MAX_BODY_CHARS),
  };
}
