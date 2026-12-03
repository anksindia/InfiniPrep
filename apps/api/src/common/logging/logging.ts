import type { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { LoggerService } from "@nestjs/common";
import type { LogLevel } from "@infiniprep/config/server";
import { pino, stdSerializers, type DestinationStream, type Logger } from "pino";
import { pinoHttp } from "pino-http";

export const REQUEST_ID_HEADER = "X-Request-Id";
// A caller-supplied ID is reused only if it cannot smuggle anything into logs.
const SAFE_REQUEST_ID = /^[A-Za-z0-9._:-]{8,128}$/;
const REDACTED = "[REDACTED]";

const SENSITIVE_KEYS = [
  "password",
  "newPassword",
  "currentPassword",
  "secret",
  "token",
  "accessToken",
  "refreshToken",
  "idToken",
  "apiKey",
  "otp",
  "authorization",
  "cookie",
];

// pino's redaction is path based; cover sensitive keys up to three levels deep.
const REDACT_PATHS = [
  "req.headers.authorization",
  "req.headers.cookie",
  'req.headers["x-api-key"]',
  'res.headers["set-cookie"]',
  ...SENSITIVE_KEYS.flatMap((key) => [key, `*.${key}`, `*.*.${key}`, `*.*.*.${key}`]),
];

const SENSITIVE_QUERY =
  /^(password|secret|token|access_token|refresh_token|id_token|api_key|apikey|otp|code|signature|sig)$/i;

/**
 * Removes credentials from free text such as error messages and stacks, which
 * path-based redaction cannot see: URL userinfo and `key=value` style secrets.
 */
export function scrubSecrets(text: string): string {
  return text
    .replace(/([a-z][a-z0-9+.-]*:\/\/[^\s:/@]*:)[^\s@/]+@/gi, `$1${REDACTED}@`)
    .replace(
      /\b(password|passwd|pwd|secret|token|api[_-]?key|authorization)(["']?\s*[:=]\s*["']?)(bearer\s+)?[^\s"'&,;}]+/gi,
      `$1$2${REDACTED}`,
    );
}

function scrubUrl(url: string | undefined): string | undefined {
  if (!url?.includes("?")) return url;
  const [path, query] = url.split("?", 2) as [string, string];
  const params = new URLSearchParams(query);
  for (const key of params.keys()) if (SENSITIVE_QUERY.test(key)) params.set(key, REDACTED);
  return `${path}?${params.toString().replaceAll("%5BREDACTED%5D", REDACTED)}`;
}

function serializeError(error: Error): ReturnType<typeof stdSerializers.err> {
  const serialized = stdSerializers.err(error);
  return {
    ...serialized,
    message: scrubSecrets(serialized.message),
    stack: scrubSecrets(serialized.stack),
  };
}

export interface LoggingOptions {
  level: LogLevel;
  pretty: boolean;
  /** Tests pass an in-memory stream; otherwise logs go to stdout. */
  destination?: DestinationStream | undefined;
}

export function createRootLogger({ level, pretty, destination }: LoggingOptions): Logger {
  return pino(
    {
      level,
      base: { service: "infiniprep-api" },
      redact: { paths: REDACT_PATHS, censor: REDACTED },
      serializers: { err: serializeError },
      ...(pretty && !destination
        ? { transport: { target: "pino-pretty", options: { singleLine: true } } }
        : {}),
    },
    destination,
  );
}

type Middleware = (
  req: IncomingMessage,
  res: ServerResponse,
  next: (error?: unknown) => void,
) => void;

/**
 * Assigns each request an ID (echoed as X-Request-Id), logs one line when it
 * completes and makes the request logger current for everything it triggers.
 * Mount it before any other middleware so even rejected bodies are traced.
 */
export function requestLogging(root: Logger, context: AsyncLocalStorage<Logger>): Middleware[] {
  const httpLogger = pinoHttp({
    logger: root,
    genReqId: (req, res) => {
      const incoming = req.headers["x-request-id"];
      const id =
        typeof incoming === "string" && SAFE_REQUEST_ID.test(incoming) ? incoming : randomUUID();
      res.setHeader(REQUEST_ID_HEADER, id);
      return id;
    },
    customLogLevel: (req, res, error) => {
      // Probes arrive every few seconds: successes are silent and a failing
      // readiness check is a warning, not one error per probe during an outage.
      if (req.url?.startsWith("/health/")) return res.statusCode >= 400 ? "warn" : "silent";
      if (error || res.statusCode >= 500) return "error";
      return res.statusCode >= 400 ? "warn" : "info";
    },
    serializers: {
      // pino-http installs its own error serializer unless given this one.
      err: serializeError,
      // Only what tracing needs; headers that may carry credentials are left out
      // and also redacted by path in case a serializer changes.
      req: (req: {
        id: string;
        method: string;
        url: string;
        headers: Record<string, unknown>;
        remoteAddress?: string;
        raw: { ip?: string };
      }) => ({
        id: req.id,
        method: req.method,
        url: scrubUrl(req.url),
        userAgent: req.headers["user-agent"],
        origin: req.headers.origin,
        // Express's req.ip honours `trust proxy`, so this is the client behind a load balancer.
        clientIp: req.raw.ip ?? req.remoteAddress,
      }),
      res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
    },
  });

  return [
    httpLogger,
    (req, _res, next) => context.run((req as IncomingMessage & { log: Logger }).log, next),
  ];
}

/**
 * Routes Nest's Logger calls into pino, attaching the current request's ID
 * when there is one. Strings are scrubbed; objects go through path redaction.
 */
export class PinoNestLogger implements LoggerService {
  constructor(
    private readonly root: Logger,
    private readonly context: AsyncLocalStorage<Logger>,
  ) {}

  private write(
    level: "info" | "warn" | "error" | "debug" | "trace" | "fatal",
    message: unknown,
    params: unknown[],
    stack?: string,
  ): void {
    const logger = this.context.getStore() ?? this.root;
    const context = typeof params.at(-1) === "string" ? (params.at(-1) as string) : undefined;
    const fields: Record<string, unknown> = { context };
    if (stack) fields.stack = scrubSecrets(stack);
    if (message instanceof Error) {
      logger[level]({ ...fields, err: message }, scrubSecrets(message.message));
    } else if (typeof message === "object" && message !== null) {
      logger[level]({ ...fields, ...(message as Record<string, unknown>) });
    } else {
      logger[level](fields, scrubSecrets(String(message)));
    }
  }

  log(message: unknown, ...params: unknown[]): void {
    this.write("info", message, params);
  }

  warn(message: unknown, ...params: unknown[]): void {
    this.write("warn", message, params);
  }

  error(message: unknown, ...params: unknown[]): void {
    // Nest passes (message, stack, context) or (message, context).
    const stack = params.length > 1 && typeof params[0] === "string" ? params[0] : undefined;
    this.write("error", message, stack ? params.slice(1) : params, stack);
  }

  debug(message: unknown, ...params: unknown[]): void {
    this.write("debug", message, params);
  }

  verbose(message: unknown, ...params: unknown[]): void {
    this.write("trace", message, params);
  }

  fatal(message: unknown, ...params: unknown[]): void {
    this.write("fatal", message, params);
  }
}
