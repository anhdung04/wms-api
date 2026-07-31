import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from "@nestjs/common";
import { Observable, tap } from "rxjs";
import { MetricsService } from "~/modules/platform/metrics.service";

@Injectable()
export class MetricsInterceptor implements NestInterceptor {
  constructor(private readonly metricsService: MetricsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== "http") {
      return next.handle();
    }

    const http = context.switchToHttp();
    const req = http.getRequest<
      Request & {
        method: string;
        route?: { path?: string };
        originalUrl?: string;
        url?: string;
      }
    >();
    const res = http.getResponse<{ statusCode: number }>();
    const started = process.hrtime.bigint();

    return next.handle().pipe(
      tap({
        next: () => this.record(req, res.statusCode, started),
        error: () => this.record(req, res.statusCode || 500, started),
      }),
    );
  }

  private record(
    req: {
      method: string;
      route?: { path?: string };
      originalUrl?: string;
      url?: string;
    },
    status: number,
    started: bigint,
  ) {
    const elapsedNs = Number(process.hrtime.bigint() - started);
    const seconds = elapsedNs / 1e9;
    const path = req.route?.path || req.originalUrl || req.url || "unknown";
    this.metricsService.observeHttp(req.method, path, status, seconds);
  }
}
