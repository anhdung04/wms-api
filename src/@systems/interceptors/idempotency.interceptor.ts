import {
  CallHandler,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  NestInterceptor,
} from "@nestjs/common";
import { Observable, throwError } from "rxjs";
import { catchError, tap } from "rxjs/operators";
import { RequestContext } from "~/@core/context";
import { KEY_HEADER, KEY_SESSION_CONTEXT } from "~/common/constants";
import { IdempotencyService } from "~/modules/@share/idempotency/idempotency.service";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(private readonly idempotencyService: IdempotencyService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== "http") {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest();
    const method = String(request.method ?? "GET").toUpperCase();
    if (!MUTATING_METHODS.has(method)) {
      return next.handle();
    }

    const rawHeader = request.headers[KEY_HEADER.IDEMPOTENCY_KEY];
    const idempotencyKey = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
    if (!idempotencyKey || typeof idempotencyKey !== "string") {
      return next.handle();
    }

    const tenantId =
      RequestContext.getAttribute<string>(KEY_SESSION_CONTEXT.TENANT) ?? null;
    if (!tenantId) {
      return next.handle();
    }

    const path = normalizePath(request);
    const claimPromise = this.idempotencyService.claim({
      tenantId,
      idempotencyKey: idempotencyKey.trim(),
      method,
      path,
    });

    return new Observable((subscriber) => {
      claimPromise
        .then((claim) => {
          if (claim.action === "replay") {
            subscriber.next(claim.body);
            subscriber.complete();
            return;
          }
          if (claim.action === "conflict") {
            subscriber.error(
              new HttpException(
                "Request with this Idempotency-Key is still in progress",
                HttpStatus.CONFLICT,
              ),
            );
            return;
          }

          const recordId = claim.recordId;
          next
            .handle()
            .pipe(
              tap((body) => {
                void this.idempotencyService
                  .complete(recordId, HttpStatus.OK, body)
                  .catch(() => undefined);
              }),
              catchError((error) => {
                void this.idempotencyService
                  .fail(recordId)
                  .catch(() => undefined);
                return throwError(() => error);
              }),
            )
            .subscribe({
              next: (value) => subscriber.next(value),
              error: (err) => subscriber.error(err),
              complete: () => subscriber.complete(),
            });
        })
        .catch((err) => subscriber.error(err));
    });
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
