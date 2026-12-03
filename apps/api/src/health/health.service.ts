import { Inject, Injectable } from "@nestjs/common";
import type { HealthCheckName, HealthCheckResult, ReadinessReport } from "@infiniprep/types";
import type { Redis } from "ioredis";
import type pg from "pg";
import { DB_POOL } from "../infra/database.js";
import { REDIS_CLIENT } from "../infra/redis.js";

/** Each dependency check gives up after this long, so a probe never hangs. */
export const CHECK_TIMEOUT_MS = 1_000;

class CheckTimeout extends Error {}

async function timed(check: () => Promise<unknown>): Promise<HealthCheckResult> {
  const started = performance.now();
  let timer: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      check(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new CheckTimeout()), CHECK_TIMEOUT_MS);
      }),
    ]);
    return { status: "up", latencyMs: Math.round(performance.now() - started) };
  } catch (error) {
    return {
      status: "down",
      latencyMs: Math.round(performance.now() - started),
      reason: error instanceof CheckTimeout ? "timeout" : "unreachable",
    };
  } finally {
    clearTimeout(timer);
  }
}

@Injectable()
export class HealthService {
  // Concurrent probes share one in-flight check instead of piling onto the dependencies.
  private inFlight: Promise<ReadinessReport> | undefined;

  constructor(
    @Inject(DB_POOL) private readonly pool: pg.Pool,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  readiness(): Promise<ReadinessReport> {
    this.inFlight ??= this.runChecks().finally(() => {
      this.inFlight = undefined;
    });
    return this.inFlight;
  }

  private async runChecks(): Promise<ReadinessReport> {
    const [database, redis] = await Promise.all([
      timed(() => this.pool.query("SELECT 1")),
      timed(() => this.redis.ping()),
    ]);
    const checks: Record<HealthCheckName, HealthCheckResult> = { database, redis };
    const allUp = Object.values(checks).every((check) => check.status === "up");
    return { status: allUp ? "ok" : "unavailable", checks };
  }
}
