import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { readServerConfig } from "@infiniprep/config/server";
import { AppModule } from "./app.module.js";

async function bootstrap(): Promise<void> {
  const { apiPort } = readServerConfig();
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.disable("x-powered-by");
  app.enableShutdownHooks();
  await app.listen(apiPort);
}

await bootstrap();
