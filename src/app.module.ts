import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from "@nestjs/common";
import { configEnv } from "./@config/env";
import * as allModules from "./modules";
import { ContextMiddleware, LoggerMiddleware } from "./@systems/middlewares";
import { JwtModule } from "@nestjs/jwt";
import { ScheduleModule } from "@nestjs/schedule";
import { SharedCacheModule } from "./modules/@share/cache.module";
import { ShareModule } from "./modules/@share";
import { PlatformModule } from "./modules/platform/platform.module";
import {
  AcceptLanguageResolver,
  HeaderResolver,
  I18nModule,
  QueryResolver,
} from "nestjs-i18n";
import { join } from "path";
import { databases } from "./databases";
import { PassportModule } from "@nestjs/passport";
import { EventEmitterModule } from "@nestjs/event-emitter";

const { JWT_EXPIRY, JWT_SECRET } = configEnv();

const globalModules = [
  JwtModule.register({
    global: true,
    secret: JWT_SECRET,
    signOptions: { expiresIn: JWT_EXPIRY, algorithm: "HS256" },
  }),
  ScheduleModule.forRoot(),
  EventEmitterModule.forRoot(),
  SharedCacheModule,
  ShareModule,
  PlatformModule,
  I18nModule.forRootAsync({
    useFactory: () => ({
      fallbackLanguage: "vi",
      loaderOptions: { path: join(__dirname, "/assets/locales/"), watch: true },
      typesOutputPath: join(__dirname, "../src/assets/i18n.generated.ts"),
    }),
    resolvers: [
      new HeaderResolver(["x-lang"]),
      { use: QueryResolver, options: ["lang"] },
      AcceptLanguageResolver,
    ],
  }),
  PassportModule,
];

const modules = Object.values(allModules);

@Module({ imports: [...databases, ...globalModules, ...modules] })
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(ContextMiddleware, LoggerMiddleware)
      .forRoutes({ path: "*", method: RequestMethod.ALL });
  }
}
