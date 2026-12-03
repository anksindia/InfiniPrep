import "reflect-metadata";
import { existsSync } from "node:fs";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { ConfigError, readServerConfig, type ServerConfig } from "@infiniprep/config/server";
import { AppModule } from "./app.module.js";

// Local development reads the repository-root .env shared with compose.yaml.
// Variables already set in the environment win; deployments inject them directly.
const localEnvFile = new URL("../../../.env", import.meta.url);
if (process.env.NODE_ENV !== "production" && existsSync(localEnvFile)) {
  process.loadEnvFile(localEnvFile);
}

function loadConfig(): ServerConfig {
  try {
    return readServerConfig();
  } catch (error) {
    if (error instanceof ConfigError) {
      console.error(error.message);
      process.exit(1);
    }
    throw error;
  }
}

async function bootstrap(): Promise<void> {
  const { apiPort } = loadConfig();
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.disable("x-powered-by");
  app.enableShutdownHooks();
  await app.listen(apiPort);
}

await bootstrap();
