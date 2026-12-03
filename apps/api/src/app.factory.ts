import { VersioningType } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from "@nestjs/swagger";
import type { NodeEnv } from "@infiniprep/config/server";
import { AppModule } from "./app.module.js";

export const OPENAPI_JSON_PATH = "openapi.json";

export interface AppOptions {
  nodeEnv: NodeEnv;
}

export function buildOpenApiDocument(app: NestExpressApplication): OpenAPIObject {
  const config = new DocumentBuilder().setTitle("Infinity SI Academy API").setVersion("1").build();
  return SwaggerModule.createDocument(app, config);
}

/**
 * Builds the configured application without listening, so main.ts and tests
 * get the same routes, versioning and OpenAPI contract.
 */
export async function createApp({ nodeEnv }: AppOptions): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule,
    nodeEnv === "test" ? { logger: false } : {},
  );
  app.disable("x-powered-by");
  app.enableShutdownHooks();
  // Routes opt in with `version: "1"` and are served under /v1.
  app.enableVersioning({ type: VersioningType.URI });

  // The JSON contract is always served; the interactive UI only outside production.
  SwaggerModule.setup("docs", app, buildOpenApiDocument(app), {
    ui: nodeEnv !== "production",
    raw: ["json"],
    jsonDocumentUrl: OPENAPI_JSON_PATH,
  });
  return app;
}
