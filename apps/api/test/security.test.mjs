// HTTP headers, CORS and the Redis-backed rate limit shared across instances.
// Needs the local Redis from compose.yaml. Run after `pnpm build`.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, test } from "node:test";
import { ALLOWED_ORIGIN, startApp, testConfig } from "./support.mjs";

describe("headers and CORS", () => {
  let app;
  let baseUrl;

  before(async () => {
    ({ app, baseUrl } = await startApp());
  });

  after(async () => {
    await app?.close();
  });

  test("security headers are set and the framework is not advertised", async () => {
    const response = await fetch(`${baseUrl}/v1/status`);
    assert.equal(response.status, 200);
    const h = response.headers;
    assert.equal(h.get("x-content-type-options"), "nosniff");
    assert.equal(h.get("x-frame-options"), "SAMEORIGIN");
    assert.match(h.get("strict-transport-security") ?? "", /max-age=\d+/);
    assert.match(h.get("content-security-policy") ?? "", /default-src 'self'/);
    assert.equal(h.get("referrer-policy"), "no-referrer");
    assert.equal(h.get("x-powered-by"), null);
  });

  test("an allowed origin gets CORS headers on requests and preflights", async () => {
    const simple = await fetch(`${baseUrl}/v1/status`, { headers: { origin: ALLOWED_ORIGIN } });
    assert.equal(simple.headers.get("access-control-allow-origin"), ALLOWED_ORIGIN);
    assert.equal(simple.headers.get("access-control-allow-credentials"), "true");

    const preflight = await fetch(`${baseUrl}/v1/status`, {
      method: "OPTIONS",
      headers: {
        origin: ALLOWED_ORIGIN,
        "access-control-request-method": "POST",
        "access-control-request-headers": "content-type",
      },
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get("access-control-allow-origin"), ALLOWED_ORIGIN);
    assert.match(preflight.headers.get("access-control-allow-methods") ?? "", /POST/);
  });

  test("a denied origin gets no CORS headers, so browsers block the response", async () => {
    for (const origin of ["https://evil.example", "http://localhost:3000.evil.example", "null"]) {
      const simple = await fetch(`${baseUrl}/v1/status`, { headers: { origin } });
      assert.equal(simple.headers.get("access-control-allow-origin"), null, origin);

      const preflight = await fetch(`${baseUrl}/v1/status`, {
        method: "OPTIONS",
        headers: { origin, "access-control-request-method": "POST" },
      });
      assert.equal(preflight.headers.get("access-control-allow-origin"), null, origin);
      assert.equal(preflight.headers.get("access-control-allow-credentials"), null, origin);
    }
  });
});

describe("rate limit shared by two API instances", () => {
  const LIMIT = 3;
  let first;
  let second;

  before(async () => {
    const config = testConfig({ rateLimit: { limit: LIMIT, windowSeconds: 60 } });
    // Same Redis and key prefix: the two processes-in-one stand in for two instances.
    const rateLimitKeyPrefix = `test-rate-limit:${randomUUID()}`;
    first = await startApp({ config, rateLimitKeyPrefix });
    second = await startApp({ config, rateLimitKeyPrefix });
    assert.notEqual(first.baseUrl, second.baseUrl);
  });

  after(async () => {
    await first?.app.close();
    await second?.app.close();
  });

  test("requests to either instance draw from one budget", async () => {
    const statuses = [];
    for (const { baseUrl } of [first, second, first]) {
      statuses.push((await fetch(`${baseUrl}/v1/status`)).status);
    }
    assert.deepEqual(statuses, [200, 200, 200]);

    for (const { baseUrl } of [second, first]) {
      const response = await fetch(`${baseUrl}/v1/status`);
      assert.equal(response.status, 429);
      assert.ok(Number(response.headers.get("retry-after")) > 0, "Retry-After is missing");
      const body = await response.json();
      assert.equal(body.error.code, "RATE_LIMITED");
      assert.equal(body.error.message, "Too many requests. Try again later.");
    }
  });
});
