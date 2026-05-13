import { MiddlewareConsumer, NestModule } from "@nestjs/common";
import { ChildModule, lazyLoadClasses } from "ape-nestjs-typeorm3-kit";
import { REFIX_MODULE } from "../config-module";
const controllers = lazyLoadClasses(__dirname, [".controller"]);
const services = lazyLoadClasses(__dirname, [".service"]);

@ChildModule({
  prefix: REFIX_MODULE.publics,
  imports: [],
  providers: [...services],
  controllers: [...controllers],
})
export class PublicsModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {}
}
