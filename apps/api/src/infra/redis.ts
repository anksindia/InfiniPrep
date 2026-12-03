import {
  type DynamicModule,
  Global,
  Inject,
  Logger,
  Module,
  type OnApplicationShutdown,
} from "@nestjs/common";
import { Redis } from "ioredis";

export const REDIS_CLIENT = Symbol("REDIS_CLIENT");

/**
 * One shared connection per process. Commands fail fast instead of queueing
 * while Redis is unreachable, so request paths never hang on it.
 */
export function createRedisClient(url: string): Redis {
  return new Redis(url, {
    lazyConnect: true,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    connectTimeout: 2_000,
    commandTimeout: 1_000,
  });
}

@Global()
@Module({})
export class RedisModule implements OnApplicationShutdown {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  static forRoot(url: string): DynamicModule {
    return {
      module: RedisModule,
      providers: [
        {
          provide: REDIS_CLIENT,
          useFactory: (): Redis => {
            const logger = new Logger("Redis");
            const redis = createRedisClient(url);
            let lastErrorAt = 0;
            // ioredis reconnects on its own; log at most every 10s and never the URL.
            redis.on("error", (error: Error) => {
              const now = Date.now();
              if (now - lastErrorAt < 10_000) return;
              lastErrorAt = now;
              logger.warn(`Connection problem: ${error.name}`);
            });
            // Startup must not wait on Redis: the process stays live while readiness fails.
            redis.connect().catch(() => undefined);
            return redis;
          },
        },
      ],
      exports: [REDIS_CLIENT],
    };
  }

  onApplicationShutdown(): void {
    this.redis.disconnect();
  }
}
