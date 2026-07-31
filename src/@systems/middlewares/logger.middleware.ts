import { Injectable, Logger, NestMiddleware } from "@nestjs/common";
import { Request, Response } from "express";
import { RequestContext } from "~/@core/context";
import { REQUEST_ID_ATTR } from "~/common/constants/key-header";

@Injectable()
export class LoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger("HTTP");

  use(req: Request, res: Response, next: Function) {
    const requestId =
      RequestContext.getAttribute<string>(REQUEST_ID_ATTR) || "-";
    const { method, originalUrl } = req;

    this.logger.log(`[${requestId}] → ${method} ${originalUrl}`);

    res.on("finish", () => {
      this.logger.log(
        `[${requestId}] ← ${method} ${originalUrl} ${res.statusCode}`,
      );
    });

    next();
  }
}
