/**
 * Server-only configuration. The package exports map this entry to `null`
 * for the browser condition, so a client bundle that imports it fails to build.
 */
export interface ServerConfig {
  apiPort: number;
}

// Safe local fallback only; Task 017 replaces this with validated configuration.
const DEFAULT_API_PORT = 3001;

export function readServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  return {
    apiPort: Number(env.PORT ?? DEFAULT_API_PORT),
  };
}
