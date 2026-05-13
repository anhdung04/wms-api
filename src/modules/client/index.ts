import { MiddlewareConsumer, NestModule } from "@nestjs/common";
import { ChildModule, lazyLoadClasses } from "ape-nestjs-typeorm3-kit";
import { REFIX_MODULE } from "../config-module";
import { PrimaryRepoModule } from "~/domains/primary/primary-repo.module";
const controllers = lazyLoadClasses(__dirname, [".controller"]);
const services = lazyLoadClasses(__dirname, [".service"]);

@ChildModule({
  prefix: REFIX_MODULE.client,
  imports: [PrimaryRepoModule],
  providers: [...services],
  controllers: [...controllers],
})
export class ClientModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {}
}
