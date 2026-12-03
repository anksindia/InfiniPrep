import { AsyncLocalStorage } from "node:async_hooks";
import { ValidationPipe, VersioningType } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from "@nestjs/swagger";
import type { ServerConfig } from "@infiniprep/config/server";
import helmet from "helmet";
import type { DestinationStream, Logger } from "pino";
import { AppModule } from "./app.module.js";
import {
  ApiErrorResponse,
  InputValidationException,
  toValidationDetails,
} from "./common/errors/api-error.js";
import { ApiExceptionFilter } from "./common/errors/api-exception.filter.js";
import {
  createRootLogger,
  PinoNestLogger,
  REQUEST_ID_HEADER,
  requestLogging,
} from "./common/logging/logging.js";

export const OPENAPI_JSON_PATH = "openapi.json";

export type AppConfig = Pick<
  ServerConfig,
  "nodeEnv" | "logging" | "trustProxyHops" | "cors" | "rateLimit" | "database" | "redis"
>;

const corsOptions = {
  origin: true,
  credentials: true,
  methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"],
  exposedHeaders: ["Retry-After", REQUEST_ID_HEADER],
  maxAge: 600,
};

export interface AppOptions {
  config: AppConfig;
  /** Mounts the test-only routes under /v1/contract-fixtures. */
  contractFixtures?: boolean;
  /** Redis key prefix for rate-limit counters; tests isolate each run with their own. */
  rateLimitKeyPrefix?: string;
  /** Where logs go instead of stdout; tests capture them in memory. */
  logDestination?: DestinationStream | undefined;
}

export function buildOpenApiDocument(app: NestExpressApplication): OpenAPIObject {
  const config = new DocumentBuilder().setTitle("Infinity SI Academy API").setVersion("1").build();
  return SwaggerModule.createDocument(app, config, { extraModels: [ApiErrorResponse] });
}

/**
 * Builds the configured application without listening, so main.ts and tests
 * get the same routes, versioning, validation, errors and OpenAPI contract.
 */
export async function createApp({
  config,
  contractFixtures = false,
  rateLimitKeyPrefix = "rate-limit",
  logDestination,
}: AppOptions): Promise<NestExpressApplication> {
  const { nodeEnv } = config;
  if (contractFixtures && nodeEnv === "production") {
    throw new Error("Contract fixture routes must not be mounted in production");
  }
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule.register({
      database: config.database,
      redisUrl: config.redis.url,
      rateLimit: { ...config.rateLimit, keyPrefix: rateLimitKeyPrefix },
      contractFixtures,
    }),
    // Body parsers are mounted below, after request logging, so rejected bodies are traced too.
    { bodyParser: false, bufferLogs: true },
  );
  const rootLogger = createRootLogger({ ...config.logging, destination: logDestination });
  const requestContext = new AsyncLocalStorage<Logger>();
  app.useLogger(new PinoNestLogger(rootLogger, requestContext));
  app.use(...requestLogging(rootLogger, requestContext));

  app.disable("x-powered-by");
  // Rate limits key on the client IP, which is only real behind a known number of proxies.
  app.set("trust proxy", config.trustProxyHops);
  app.use(helmet());
  // Origins outside the list get no CORS headers at all, so browsers block the response.
  const allowedOrigins = new Set(config.cors.allowedOrigins);
  app.enableCors((request: { header(name: string): string | undefined }, callback) => {
    const origin = request.header("origin");
    callback(
      null,
      origin !== undefined && allowedOrigins.has(origin) ? corsOptions : { origin: false },
    );
  });
  app.useBodyParser("json");
  app.useBodyParser("urlencoded", { extended: true });
  app.enableShutdownHooks();
  // Routes opt in with `version: "1"` and are served under /v1.
  app.enableVersioning({ type: VersioningType.URI });

  app.useGlobalFilters(new ApiExceptionFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      // Unknown fields are rejected rather than silently dropped.
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      // Constraint messages only; never echo the submitted values back.
      validationError: { target: false, value: false },
      exceptionFactory: (errors) => new InputValidationException(toValidationDetails(errors)),
    }),
  );

  // The JSON contract is always served; the interactive UI only outside production.
  SwaggerModule.setup("docs", app, buildOpenApiDocument(app), {
    ui: nodeEnv !== "production",
    raw: ["json"],
    jsonDocumentUrl: OPENAPI_JSON_PATH,
  });
  return app;
}
