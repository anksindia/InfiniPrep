// Applies every migration to a brand-new database, then drops it.
//   DATABASE_URL=postgresql://... node scripts/migration-smoke.mjs
// Migrations use Prisma's layout (prisma/migrations/<name>/migration.sql), applied
// in name order. When T04 adds Prisma, swap the apply loop for `prisma migrate deploy`.
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import pg from "pg";

const MIGRATIONS_DIR = fileURLToPath(new URL("../prisma/migrations/", import.meta.url));
const adminUrl =
  process.env.DATABASE_URL ??
  "postgresql://infiniprep:infiniprep_dev_only@127.0.0.1:5432/infiniprep";

async function listMigrations() {
  const entries = await readdir(MIGRATIONS_DIR, { withFileTypes: true }).catch((error) => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

async function withClient(url, fn) {
  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 5_000 });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

const migrations = await listMigrations();
const database = `migration_smoke_${Date.now()}_${process.pid}`;
const smokeUrl = new URL(adminUrl);
smokeUrl.pathname = `/${database}`;

await withClient(adminUrl, (client) => client.query(`CREATE DATABASE "${database}"`));
let failed = false;
try {
  await withClient(smokeUrl.toString(), async (client) => {
    for (const name of migrations) {
      const sql = await readFile(`${MIGRATIONS_DIR}${name}/migration.sql`, "utf8");
      try {
        await client.query("BEGIN");
        await client.query(sql);
        await client.query("COMMIT");
        console.log(`applied ${name}`);
      } catch (error) {
        await client.query("ROLLBACK");
        console.error(`FAILED ${name}: ${error.message}`);
        failed = true;
        return;
      }
    }
    const { rows } = await client.query(
      "SELECT count(*)::int AS tables FROM information_schema.tables WHERE table_schema = 'public'",
    );
    console.log(
      `${migrations.length} migration(s) applied to a fresh database; ${rows[0].tables} table(s) in public.`,
    );
  });
} finally {
  await withClient(adminUrl, (client) =>
    client.query(`DROP DATABASE IF EXISTS "${database}" WITH (FORCE)`),
  );
}
if (failed) process.exit(1);
