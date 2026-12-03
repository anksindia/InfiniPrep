// Liveness and readiness. Needs the local PostgreSQL and Redis from compose.yaml
// (`pnpm services:up`). Run after `pnpm build`.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { CHECK_TIMEOUT_MS } from "../dist/health/health.service.js";
import { startApp, testConfig } from "./support.mjs";

// Readiness must answer within the check timeout plus a little HTTP overhead.
const READY_BUDGET_MS = CHECK_TIMEOUT_MS + 500;

async function probe(baseUrl, path) {
  const started = performance.now();
  const response = await fetch(`${baseUrl}${path}`);
  return { response, body: await response.json(), ms: performance.now() - started };
}

describe("with PostgreSQL and Redis available", () => {
  let app;
  let baseUrl;

  before(async () => {
    ({ app, baseUrl } = await startApp());
  });

  after(async () => {
    await app?.close();
  });

  test("live and ready both answer 200", async () => {
    const live = await probe(baseUrl, "/health/live");
    assert.equal(live.response.status, 200);
    assert.deepEqual(live.body, { status: "ok" });

    const ready = await probe(baseUrl, "/health/ready");
    assert.equal(ready.response.status, 200);
    assert.equal(ready.body.status, "ok");
    assert.equal(ready.body.checks.database.status, "up");
    assert.equal(ready.body.checks.redis.status, "up");
  });
});

for (const [label, url, reasons] of [
  // Nothing listens on port 1: the connection is refused at once.
  ["refused", "postgresql://infiniprep:fixture-secret@127.0.0.1:1/infiniprep", ["unreachable"]],
  // TEST-NET-1 is never routed: the connection hangs until something gives up.
  [
    "blackholed",
    "postgresql://infiniprep:fixture-secret@192.0.2.1:5432/infiniprep",
    ["timeout", "unreachable"],
  ],
]) {
  describe(`with PostgreSQL ${label}`, () => {
    let app;
    let baseUrl;

    before(async () => {
      const config = testConfig();
      ({ app, baseUrl } = await startApp({ config: { ...config, database: { url, poolMax: 2 } } }));
    });

    after(async () => {
      await app?.close();
    });

    test("the process stays live while readiness fails within its timeout", async () => {
      const live = await probe(baseUrl, "/health/live");
      assert.equal(live.response.status, 200);

      for (let i = 0; i < 2; i++) {
        const ready = await probe(baseUrl, "/health/ready");
        assert.equal(ready.response.status, 503);
        assert.ok(ready.ms < READY_BUDGET_MS, `readiness took ${Math.round(ready.ms)} ms`);
        assert.equal(ready.body.status, "unavailable");
        assert.equal(ready.body.checks.database.status, "down");
        assert.ok(
          reasons.includes(ready.body.checks.database.reason),
          ready.body.checks.database.reason,
        );
        assert.equal(ready.body.checks.redis.status, "up");
        assert.doesNotMatch(
          JSON.stringify(ready.body),
          /fixture-secret|192\.0\.2\.1|127\.0\.0\.1|ECONN/,
        );
      }

      // Other routes keep working; only readiness reflects the outage.
      assert.equal((await fetch(`${baseUrl}/v1/status`)).status, 200);
      assert.equal((await probe(baseUrl, "/health/live")).response.status, 200);
    });
  });
}

describe("probes and rate limits", () => {
  let app;
  let baseUrl;

  before(async () => {
    ({ app, baseUrl } = await startApp({
      config: testConfig({ rateLimit: { limit: 1, windowSeconds: 60 } }),
    }));
  });

  after(async () => {
    await app?.close();
  });

  test("health probes are never rate limited", async () => {
    for (let i = 0; i < 3; i++) {
      assert.equal((await fetch(`${baseUrl}/health/live`)).status, 200);
      assert.equal((await fetch(`${baseUrl}/health/ready`)).status, 200);
    }
    assert.equal((await fetch(`${baseUrl}/v1/status`)).status, 200);
    assert.equal((await fetch(`${baseUrl}/v1/status`)).status, 429);
  });

  test("20 concurrent readiness probes all answer", async () => {
    const results = await Promise.all(
      Array.from({ length: 20 }, () => probe(baseUrl, "/health/ready")),
    );
    assert.ok(results.every((r) => r.response.status === 200));
  });
});
