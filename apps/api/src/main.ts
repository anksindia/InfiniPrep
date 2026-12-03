import "reflect-metadata";
import { existsSync } from "node:fs";
import { ConfigError, readServerConfig, type ServerConfig } from "@infiniprep/config/server";
import { createApp } from "./app.factory.js";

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
  const { apiPort, nodeEnv } = loadConfig();
  const app = await createApp({ nodeEnv });
  await app.listen(apiPort);
}

await bootstrap();
