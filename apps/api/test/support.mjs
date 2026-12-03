// Shared helpers for tests that boot the built app. Rate-limit tests need the
// local Redis from compose.yaml (`pnpm services:up`).
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createApp } from "../dist/app.factory.js";
import { REDIS_CLIENT } from "../dist/infra/redis.js";

export const ALLOWED_ORIGIN = "http://localhost:3000";

export function testConfig(overrides = {}) {
  return {
    nodeEnv: "test",
    trustProxyHops: 0,
    cors: { allowedOrigins: [ALLOWED_ORIGIN] },
    rateLimit: { limit: 1000, windowSeconds: 60 },
    redis: { url: process.env.REDIS_URL ?? "redis://:infiniprep_dev_only@127.0.0.1:6380" },
    ...overrides,
  };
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
