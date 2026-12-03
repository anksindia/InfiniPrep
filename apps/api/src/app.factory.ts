import { ValidationPipe, VersioningType } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from "@nestjs/swagger";
import type { NodeEnv } from "@infiniprep/config/server";
import { AppModule } from "./app.module.js";
import {
  ApiErrorResponse,
  InputValidationException,
  toValidationDetails,
} from "./common/errors/api-error.js";
import { ApiExceptionFilter } from "./common/errors/api-exception.filter.js";

export const OPENAPI_JSON_PATH = "openapi.json";

export interface AppOptions {
  nodeEnv: NodeEnv;
  /** Mounts the test-only routes under /v1/contract-fixtures. */
  contractFixtures?: boolean;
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
  nodeEnv,
  contractFixtures = false,
}: AppOptions): Promise<NestExpressApplication> {
  if (contractFixtures && nodeEnv === "production") {
    throw new Error("Contract fixture routes must not be mounted in production");
  }
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule.register({ contractFixtures }),
    nodeEnv === "test" ? { logger: false } : {},
  );
  app.disable("x-powered-by");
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
