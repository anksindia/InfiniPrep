// Shared helpers for tests that boot the built app. Rate-limit tests need the
// local Redis from compose.yaml (`pnpm services:up`).
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { Writable } from "node:stream";
import { createApp } from "../dist/app.factory.js";
import { REDIS_CLIENT } from "../dist/infra/redis.js";

export const ALLOWED_ORIGIN = "http://localhost:3000";

export function testConfig(overrides = {}) {
  return {
    nodeEnv: "test",
    logging: { level: "silent", pretty: false },
    trustProxyHops: 0,
    cors: { allowedOrigins: [ALLOWED_ORIGIN] },
    rateLimit: { limit: 1000, windowSeconds: 60 },
    database: {
      url:
        process.env.DATABASE_URL ??
        "postgresql://infiniprep:infiniprep_dev_only@127.0.0.1:5432/infiniprep",
      poolMax: 2,
    },
    redis: { url: process.env.REDIS_URL ?? "redis://:infiniprep_dev_only@127.0.0.1:6380" },
    ...overrides,
  };
}

/** An in-memory log destination; `lines` holds each parsed JSON log line. */
export function captureLogs() {
  const lines = [];
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      for (const line of chunk.toString().split("\n")) if (line) lines.push(JSON.parse(line));
      callback();
    },
  });
  return { stream, lines };
}

/** Boots an app on a random local port; each call gets its own rate-limit keys unless given a prefix. */
export async function startApp({ config = testConfig(), ...options } = {}) {
  const app = await createApp({
    config,
    rateLimitKeyPrefix: `test-rate-limit:${randomUUID()}`,
    ...options,
  });
  // The app does not wait for Redis at startup (by design); tests do, so the
  // first requests are counted instead of passing while the connection opens.
  const redis = app.get(REDIS_CLIENT);
  if (redis.status !== "ready") {
    await once(redis, "ready", { signal: AbortSignal.timeout(5_000) }).catch(() => {
      throw new Error("Redis not ready; run `pnpm services:up`");
    });
  }
  await app.listen(0, "127.0.0.1");
  return { app, baseUrl: await app.getUrl() };
}
