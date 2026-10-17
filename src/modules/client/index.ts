import {
  MiddlewareConsumer,
  NestModule,
  RequestMethod,
} from "@nestjs/common";
import { ChildModule, lazyLoadClasses } from "ape-nestjs-typeorm3-kit";
import { REFIX_MODULE } from "../config-module";
import { PrimaryRepoModule } from "~/domains/primary/primary-repo.module";
import { QueueModule } from "../queue";
import { ClientAuthModule } from "./@guards/client-auth";
import { ClientMiddleware } from "./client.middleware";

const controllers = lazyLoadClasses(__dirname, [".controller"]);
const services = lazyLoadClasses(__dirname, [".service", ".validator"]);
const gateways = lazyLoadClasses(__dirname, [".gateway"]);

@ChildModule({
  prefix: REFIX_MODULE.client,
  imports: [PrimaryRepoModule, ClientAuthModule, QueueModule.forRoot()],
  providers: [...services, ...gateways, ClientMiddleware],
  controllers: [...controllers],
})
export class ClientModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(ClientMiddleware)
      .exclude({
        path: `${REFIX_MODULE.client}/auth/*`,
        method: RequestMethod.ALL,
      })
      .forRoutes({
        path: `${REFIX_MODULE.client}/*`,
        method: RequestMethod.ALL,
      });
  }
}
