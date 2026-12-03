/**
 * Server-only configuration. The package exports map this entry to `null`
 * for the browser condition, so a client bundle that imports it fails to build.
 *
 * Every value is validated once at startup. Errors name the variable and the
 * rule it broke but never echo the value, because many of them are secrets.
 */
export type NodeEnv = "development" | "test" | "production";
export type LogLevel = "fatal" | "error" | "warn" | "info" | "debug" | "trace" | "silent";

const LOG_LEVELS: readonly LogLevel[] = [
  "fatal",
  "error",
  "warn",
  "info",
  "debug",
  "trace",
  "silent",
];

export interface ServerConfig {
  nodeEnv: NodeEnv;
  apiPort: number;
  /** `pretty` needs the pino-pretty dev dependency, so production refuses it. */
  logging: { level: LogLevel; pretty: boolean };
  /** Load balancer hops in front of the API; 0 means use the socket address. */
  trustProxyHops: number;
  cors: { allowedOrigins: string[] };
  /** Per client IP and route, counted in Redis so every API instance shares the budget. */
  rateLimit: { limit: number; windowSeconds: number };
  database: { url: string; poolMax: number };
  redis: { url: string };
  storage: { endpoint: string; accessKey: string; secretKey: string; bucket: string };
  search: { url: string; apiKey: string };
  mail: { smtpHost: string; smtpPort: number };
}

export class ConfigError extends Error {
  constructor(readonly problems: readonly string[]) {
    super(
      `Invalid server configuration (${problems.length} problem${problems.length === 1 ? "" : "s"}):\n` +
        problems.map((p) => `  - ${p}`).join("\n") +
        "\nSee .env.example for the expected variables. Values are not shown.",
    );
    this.name = "ConfigError";
  }
}

// Marker used by every placeholder secret in .env.example and compose.yaml.
const PLACEHOLDER_MARKER = "dev_only";

class Reader {
  readonly problems: string[] = [];

  constructor(private readonly env: NodeJS.ProcessEnv) {}

  private raw(name: string): string | undefined {
    const value = this.env[name]?.trim();
    return value === "" ? undefined : value;
  }

  string(name: string): string {
    const value = this.raw(name);
    if (value === undefined) this.problems.push(`${name} is required but missing or empty`);
    return value ?? "";
  }

  secret(name: string, nodeEnv: NodeEnv): string {
    const value = this.string(name);
    if (nodeEnv === "production" && value.includes(PLACEHOLDER_MARKER)) {
      this.problems.push(`${name} still holds a development placeholder in production`);
    }
    return value;
  }

  int(name: string, min: number, max: number, fallback?: number): number {
    const value = this.raw(name);
    if (value === undefined) {
      if (fallback !== undefined) return fallback;
      this.problems.push(`${name} is required but missing or empty`);
      return 0;
    }
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
      this.problems.push(`${name} must be a whole number from ${min} to ${max}`);
    }
    return parsed;
  }

  url(name: string, protocols: readonly string[]): string {
    const value = this.string(name);
    if (value === "") return value;
    let protocol: string;
    try {
      protocol = new URL(value).protocol.replace(/:$/, "");
    } catch {
      this.problems.push(`${name} must be a valid URL`);
      return value;
    }
    if (!protocols.includes(protocol)) {
      this.problems.push(`${name} must use ${protocols.map((p) => `${p}://`).join(" or ")}`);
    }
    return value;
  }

  origins(name: string): string[] {
    const value = this.string(name);
    if (value === "") return [];
    const origins = value.split(",").map((origin) => origin.trim());
    for (const origin of origins) {
      let parsed: URL | undefined;
      try {
        parsed = new URL(origin);
      } catch {
        // Reported below.
      }
      if (
        !parsed ||
        (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
        parsed.origin !== origin
      ) {
        this.problems.push(
          `${name} must be a comma-separated list of origins like https://example.com (no path or trailing slash)`,
        );
        break;
      }
    }
    return origins;
  }

  oneOf<T extends string>(name: string, allowed: readonly T[], fallback: T): T {
    const value = this.raw(name) ?? fallback;
    if ((allowed as readonly string[]).includes(value)) return value as T;
    this.problems.push(`${name} must be one of ${allowed.join(", ")}`);
    return fallback;
  }

  bool(name: string, fallback: boolean): boolean {
    const value = this.raw(name);
    if (value === undefined) return fallback;
    if (value === "true" || value === "false") return value === "true";
    this.problems.push(`${name} must be true or false`);
    return fallback;
  }

  nodeEnv(): NodeEnv {
    const value = this.raw("NODE_ENV") ?? "development";
    if (value === "development" || value === "test" || value === "production") return value;
    this.problems.push("NODE_ENV must be development, test or production");
    return "development";
  }
}

export function readServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const read = new Reader(env);
  const nodeEnv = read.nodeEnv();

  const config: ServerConfig = {
    nodeEnv,
    apiPort: read.int("PORT", 1, 65535, 3001),
    logging: {
      level: read.oneOf("LOG_LEVEL", LOG_LEVELS, "info"),
      pretty: read.bool("LOG_PRETTY", false),
    },
    trustProxyHops: read.int("TRUST_PROXY_HOPS", 0, 5, 0),
    cors: { allowedOrigins: read.origins("CORS_ALLOWED_ORIGINS") },
    rateLimit: {
      limit: read.int("RATE_LIMIT_MAX", 1, 100_000, 120),
      windowSeconds: read.int("RATE_LIMIT_WINDOW_SECONDS", 1, 3600, 60),
    },
    database: {
      url: read.url("DATABASE_URL", ["postgres", "postgresql"]),
      // Keep pools small; many API instances share one database.
      poolMax: read.int("DATABASE_POOL_MAX", 1, 100, 10),
    },
    redis: { url: read.url("REDIS_URL", ["redis", "rediss"]) },
    storage: {
      endpoint: read.url("STORAGE_ENDPOINT", ["http", "https"]),
      accessKey: read.secret("STORAGE_ACCESS_KEY", nodeEnv),
      secretKey: read.secret("STORAGE_SECRET_KEY", nodeEnv),
      bucket: read.string("STORAGE_BUCKET"),
    },
    search: {
      url: read.url("SEARCH_URL", ["http", "https"]),
      apiKey: read.secret("SEARCH_API_KEY", nodeEnv),
    },
    mail: {
      smtpHost: read.string("MAIL_SMTP_HOST"),
      smtpPort: read.int("MAIL_SMTP_PORT", 1, 65535),
    },
  };

  if (nodeEnv === "production") {
    if (config.logging.pretty) read.problems.push("LOG_PRETTY must be false in production");
    for (const name of ["DATABASE_URL", "REDIS_URL"]) {
      if (env[name]?.includes(PLACEHOLDER_MARKER)) {
        read.problems.push(`${name} still holds a development placeholder in production`);
      }
    }
  }

  if (read.problems.length > 0) throw new ConfigError(read.problems);
  return config;
}
