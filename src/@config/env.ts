import { DataSourceOptions } from "typeorm";
import { parserHelper } from "~/common/helpers/parser.helper";

export function configEnv() {
  return {
    PORT: Number(process.env.PORT),
    TZ: process.env.TZ,
    REQUEST_TIMEOUT: Number(process.env.REQUEST_TIMEOUT),
    DB_PRIMARY_TYPE: process.env.DB_PRIMARY_TYPE as DataSourceOptions["type"],
    DB_PRIMARY_HOST: process.env.DB_PRIMARY_HOST,
    DB_PRIMARY_PORT: Number(process.env.DB_PRIMARY_PORT),
    DB_PRIMARY_USERNAME: process.env.DB_PRIMARY_USERNAME,
    DB_PRIMARY_PASSWORD: process.env.DB_PRIMARY_PASSWORD,
    DB_PRIMARY_DATABASE: process.env.DB_PRIMARY_DATABASE,
    DB_PRIMARY_SYNCHRONIZE: parserHelper.stringToBoolean(
      process.env.DB_PRIMARY_SYNCHRONIZE,
    ),
    DB_PRIMARY_SSL: parserHelper.stringToBoolean(process.env.DB_PRIMARY_SSL),
    DB_PRIMARY_SSL_REJECT_UNAUTHORIZED: parserHelper.stringToBoolean(
      process.env.DB_PRIMARY_SSL_REJECT_UNAUTHORIZED,
    ),
    // SWAGGER CONFIG
    SWAGGER_TITLE: process.env.SWAGGER_TITLE,
    SWAGGER_DESCRIPTION: process.env.SWAGGER_DESCRIPTION,
    SWAGGER_VERSION: process.env.SWAGGER_VERSION,
    JWT_SECRET: process.env.JWT_SECRET,
    JWT_EXPIRY: process.env.JWT_EXPIRY,
    JWT_REFRESH_TOKEN_SECRET: process.env.JWT_REFRESH_TOKEN_SECRET,
    JWT_REFRESH_TOKEN_EXPIRY: process.env.JWT_REFRESH_TOKEN_EXPIRY,

    // TELEGRAM CONFIG
    PROJECT_NAME: process.env.PROJECT_NAME,
    SOURCE_CODE: process.env.SOURCE_CODE,
    ENVIRONMENT: process.env.ENVIRONMENT,
    LOG_URL: process.env.LOG_URL,
    PERF_THRESHOLD_DURATION: process.env.PERF_THRESHOLD_DURATION,
    PERF_THRESHOLD_MEMORY: process.env.PERF_THRESHOLD_MEMORY,
    PERF_THRESHOLD_CPU: process.env.PERF_THRESHOLD_CPU,
    TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
    TELEGRAM_GROUP_ID: process.env.TELEGRAM_GROUP_ID,
    // CONFIG MAIL SES
    SES_HOST: process.env.SES_HOST,
    SES_PORT: process.env.SES_PORT,
    SES_SECURE: parserHelper.stringToBoolean(process.env.SES_SECURE),
    SES_USER: process.env.SES_USER,
    SES_PASS: process.env.SES_PASS,
    SES_FROM: process.env.SES_FROM,
    // AWS S3 (optional — UploadFileService & S3StorageAdapter)
    AWS_S3_ACCESS_KEY_ID: process.env.AWS_S3_ACCESS_KEY_ID,
    AWS_S3_SECRET_ACCESS_KEY: process.env.AWS_S3_SECRET_ACCESS_KEY,
    AWS_S3_BUCKET_NAME: process.env.AWS_S3_BUCKET_NAME,
    AWS_S3_REGION: process.env.AWS_S3_REGION || "ap-southeast-1",
    AWS_S3_FOLDER: process.env.AWS_S3_FOLDER || "wms",
    AWS_S3_DOCUMENT_FOLDER: process.env.AWS_S3_DOCUMENT_FOLDER || "documents",
    LINK_UPLOAD_S3: process.env.LINK_UPLOAD_S3,
    // SQS CONFIG
    SQS_ENABLED: parserHelper.stringToBoolean(process.env.SQS_ENABLED),
    SQS_URL: process.env.SQS_URL,
    SQS_REGION: process.env.SQS_REGION,
    SQS_ACCESS_KEY_ID: process.env.SQS_ACCESS_KEY_ID,
    SQS_SECRET_ACCESS_KEY: process.env.SQS_SECRET_ACCESS_KEY,
    // REDIS CONFIG
    REDIS_URL: process.env.REDIS_URL,
    // CORS — comma-separated origins (never use "*" in production)
    CORS_ORIGINS: process.env.CORS_ORIGINS,
  };
}
