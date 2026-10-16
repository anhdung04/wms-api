import "reflect-metadata";
import "extensionsjs";
import * as dotenv from "dotenv";
dotenv.config();

import { NestFactory, Reflector } from "@nestjs/core";
import { AppModule } from "./app.module";
import { GLOBAL_PREFIX } from "./common/constants";
import { join } from "path";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { ValidatePipe } from "./@systems/pipe";
import * as express from "express";
import {
  ClassSerializerInterceptor,
  INestApplication,
  RequestMethod,
} from "@nestjs/common";

import { configEnv } from "./@config/env";
import { HttpExceptionFilter, TypeOrmFilter } from "./@systems/exceptions";
import { ApiException } from "./@systems/exceptions";
import {
  configSwaggerDocument,
  setupTransactionContext,
} from "ape-nestjs-typeorm3-kit";
import { I18nService, I18nValidationExceptionFilter } from "nestjs-i18n";
import { ResolvePromisesInterceptor } from "./@systems/interceptors/serializer.interceptor";
import { NestExpressApplication } from "@nestjs/platform-express";
import {
  LoggingInterceptor,
  MetricsInterceptor,
} from "./@systems/interceptors";
import { MetricsService } from "./modules/platform/metrics.service";
import { PartnerModule } from "./modules/partner";

const configSwagger = (app: INestApplication) => {
  const { SWAGGER_TITLE, SWAGGER_DESCRIPTION, SWAGGER_VERSION } = configEnv();
  const options = new DocumentBuilder()
    .setTitle(SWAGGER_TITLE)
    .setDescription(SWAGGER_DESCRIPTION)
    .setVersion(SWAGGER_VERSION)
    .addSecurity("bearer", {
      type: "http",
      scheme: "bearer",
      bearerFormat: "JWT",
    })
    .build();

  const document = SwaggerModule.createDocument(app, options, {});
  configSwaggerDocument(app, document, "swagger");

  const partnerOptions = new DocumentBuilder()
    .setTitle(`${SWAGGER_TITLE} — Partner API`)
    .setDescription("External partner integration via X-Api-Key")
    .setVersion(SWAGGER_VERSION)
    .addApiKey(
      { type: "apiKey", name: "X-Api-Key", in: "header" },
      "api-key",
    )
    .build();

  const partnerDocument = SwaggerModule.createDocument(app, partnerOptions, {
    include: [PartnerModule],
  });
  SwaggerModule.setup("api/v1/docs", app, partnerDocument);
};

const bootstrap = async () => {
  setupTransactionContext();
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const { PORT = 4001, CORS_ORIGINS } = configEnv();
  const port = Number(PORT) || 4001;

  const corsOrigins = (CORS_ORIGINS || "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
  app.enableCors({
    origin: corsOrigins.length > 0 ? corsOrigins : false,
    credentials: true,
  });
  app.setGlobalPrefix(GLOBAL_PREFIX.API, {
    exclude: [
      { path: "health", method: RequestMethod.ALL },
      { path: "health/(.*)", method: RequestMethod.ALL },
      { path: "metrics", method: RequestMethod.ALL },
    ],
  });

  app.useGlobalPipes(
    new ValidatePipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new I18nValidationExceptionFilter());
  app.useGlobalInterceptors(
    new ResolvePromisesInterceptor(),
    new ClassSerializerInterceptor(app.get(Reflector)),
    new LoggingInterceptor(),
    new MetricsInterceptor(app.get(MetricsService)),
  );

  const i18n = app.get(I18nService) as any;
  app.useGlobalFilters(new HttpExceptionFilter(i18n), new TypeOrmFilter(i18n));

  app.use(
    (
      req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      const { REQUEST_TIMEOUT = 30 * 60 * 1000 } = configEnv();
      res.setTimeout(Number(REQUEST_TIMEOUT), () => {
        next(new ApiException("REQUEST TIMEOUT"));
      });
      next();
    },
  );

  configSwagger(app);

  app.useStaticAssets(join(process.cwd(), "./src/assets/storage"), {
    prefix: "/public/",
  });

  await app.listen(port);

  console.log(`Server start on port ${port}. http://localhost:${port}`);
  console.log(`Swagger: http://localhost:${port}/swagger`);
  console.log(`Health:  http://localhost:${port}/health/ready`);
  console.log(`Metrics: http://localhost:${port}/metrics`);
  console.log("TIMEZONE:", process.env.TZ);
};

bootstrap();
