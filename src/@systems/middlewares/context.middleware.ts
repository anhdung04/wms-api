import { Injectable, NestMiddleware } from "@nestjs/common";
import { Request, Response } from "express";
import { RequestContext } from "~/@core/context";
import { ClsHook } from "~/@core/context/cls-hook";
import { KEY_HEADER, REQUEST_ID_ATTR } from "~/common/constants/key-header";

@Injectable()
export class ContextMiddleware implements NestMiddleware {
  async use(req: Request, res: Response, next: Function) {
    try {
      const requestContext = new RequestContext(req, res);
      ClsHook.run(() => {
        ClsHook.set(RequestContext.name, requestContext);

        const headerId = req.headers[KEY_HEADER.REQUEST_ID];
        const requestId =
          (typeof headerId === "string" && headerId.trim()) ||
          requestContext.id;

        RequestContext.setAttribute(REQUEST_ID_ATTR, requestId);
        res.setHeader(KEY_HEADER.REQUEST_ID, requestId);

        next();
      });
    } catch {
      next();
    }
  }
}
