import { type DynamicModule, Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import type { Redis } from "ioredis";
import { AppController } from "./app.controller.js";
import { RedisThrottlerStorage } from "./common/rate-limit/redis-throttler.storage.js";
import { HealthController } from "./health/health.controller.js";
import { HealthService } from "./health/health.service.js";
import { DatabaseModule, type DatabaseOptions } from "./infra/database.js";
import { REDIS_CLIENT, RedisModule } from "./infra/redis.js";
import { StatusController } from "./status/status.controller.js";
import { ContractFixtureController } from "./testing/contract-fixture.controller.js";

export interface AppModuleOptions {
  database: DatabaseOptions;
  redisUrl: string;
  rateLimit: {
    limit: number;
    windowSeconds: number;
    /** Redis key prefix; tests use a unique one per run. */
    keyPrefix: string;
  };
  /** Mounts test-only routes; createApp refuses this in production. */
  contractFixtures?: boolean;
}

@Module({})
export class AppModule {
  static register({
    database,
    redisUrl,
    rateLimit,
    contractFixtures = false,
  }: AppModuleOptions): DynamicModule {
    return {
      module: AppModule,
      imports: [
        DatabaseModule.forRoot(database),
        RedisModule.forRoot(redisUrl),
        ThrottlerModule.forRootAsync({
          inject: [REDIS_CLIENT],
          useFactory: (redis: Redis) => ({
            throttlers: [{ ttl: rateLimit.windowSeconds * 1000, limit: rateLimit.limit }],
            storage: new RedisThrottlerStorage(redis, rateLimit.keyPrefix),
            errorMessage: "Too many requests. Try again later.",
          }),
        }),
      ],
      controllers: [
        AppController,
        HealthController,
        StatusController,
        ...(contractFixtures ? [ContractFixtureController] : []),
      ],
      providers: [HealthService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
    };
  }
}
