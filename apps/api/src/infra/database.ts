import {
  type DynamicModule,
  Global,
  Inject,
  Logger,
  Module,
  type OnApplicationShutdown,
} from "@nestjs/common";
import pg from "pg";

export const DB_POOL = Symbol("DB_POOL");

export interface DatabaseOptions {
  url: string;
  /** Upper bound per process; many API instances share one database. */
  poolMax: number;
}

/**
 * The process-wide PostgreSQL pool. Connecting is lazy, so the API starts and
 * stays live while the database is down; readiness reports the outage.
 */
@Global()
@Module({})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(DB_POOL) private readonly pool: pg.Pool) {}

  static forRoot({ url, poolMax }: DatabaseOptions): DynamicModule {
    return {
      module: DatabaseModule,
      providers: [
        {
          provide: DB_POOL,
          useFactory: (): pg.Pool => {
            const logger = new Logger("Database");
            const pool = new pg.Pool({
              connectionString: url,
              max: poolMax,
              connectionTimeoutMillis: 2_000,
              idleTimeoutMillis: 30_000,
              query_timeout: 10_000,
            });
            // An idle client losing its connection must not crash the process; never log the URL.
            pool.on("error", (error) => logger.warn(`Idle client error: ${error.name}`));
            return pool;
          },
        },
      ],
      exports: [DB_POOL],
    };
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}
