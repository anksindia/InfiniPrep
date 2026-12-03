// Smoke test against the built app: a v1 route answers and the same route
// appears in the generated OpenAPI contract. Run after `pnpm build`.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createApp, OPENAPI_JSON_PATH } from "../dist/app.factory.js";

let app;
let baseUrl;

before(async () => {
  app = await createApp({ nodeEnv: "test" });
  await app.listen(0, "127.0.0.1");
  baseUrl = await app.getUrl();
});

after(async () => {
  await app?.close();
});

test("GET /v1/status answers", async () => {
  const response = await fetch(`${baseUrl}/v1/status`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { service: "infiniprep-api", status: "ok" });
});

test("the generated spec documents GET /v1/status", async () => {
  const response = await fetch(`${baseUrl}/${OPENAPI_JSON_PATH}`);
  assert.equal(response.status, 200);
  const spec = await response.json();
  assert.match(spec.openapi, /^3\./);
  const operation = spec.paths["/v1/status"]?.get;
  assert.ok(operation, "GET /v1/status is missing from the spec");
  assert.ok(operation.responses["200"], "GET /v1/status has no documented 200 response");
});

test("an unversioned path is not served as a v1 route", async () => {
  const response = await fetch(`${baseUrl}/status`);
  assert.equal(response.status, 404);
});
