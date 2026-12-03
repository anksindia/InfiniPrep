// Generates the OpenAPI contract from the built app (run `pnpm build` first).
//   node scripts/openapi.mjs          writes openapi.json
//   node scripts/openapi.mjs --check  fails if openapi.json is out of date
// No service is contacted: the database pool and Redis client connect lazily,
// and the app is closed before either is used.
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { buildOpenApiDocument, createApp } from "../dist/app.factory.js";

const CONTRACT = fileURLToPath(new URL("../openapi.json", import.meta.url));

// Only routes and schemas affect the spec; these values are placeholders.
const config = {
  nodeEnv: "production",
  logging: { level: "silent", pretty: false },
  trustProxyHops: 0,
  cors: { allowedOrigins: [] },
  rateLimit: { limit: 1, windowSeconds: 1 },
  database: { url: "postgresql://contract@127.0.0.1:1/contract", poolMax: 1 },
  redis: { url: "redis://127.0.0.1:1" },
};

const app = await createApp({ config });
const spec = `${JSON.stringify(buildOpenApiDocument(app), null, 2)}\n`;
await app.close();

if (process.argv.includes("--check")) {
  const committed = await readFile(CONTRACT, "utf8").catch(() => "");
  if (committed !== spec) {
    console.error(
      "apps/api/openapi.json is out of date with the code. Run `pnpm --filter @infiniprep/api openapi` and commit it.",
    );
    process.exit(1);
  }
  console.log("apps/api/openapi.json matches the code.");
} else {
  await writeFile(CONTRACT, spec);
  console.log(`Wrote ${CONTRACT}`);
}
