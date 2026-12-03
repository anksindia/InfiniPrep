// Contract tests for input validation and the shared error body. Run after `pnpm build`.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createApp, OPENAPI_JSON_PATH } from "../dist/app.factory.js";
import { startApp, testConfig } from "./support.mjs";

const ROUTE = "/v1/contract-fixtures";
const VALID = {
  email: "student@example.test",
  name: "Asha",
  age: 17,
  address: { pincode: "110001" },
};

let app;
let baseUrl;

before(async () => {
  ({ app, baseUrl } = await startApp({ contractFixtures: true }));
});

after(async () => {
  await app?.close();
});

function post(body, contentType = "application/json") {
  return fetch(`${baseUrl}${ROUTE}`, {
    method: "POST",
    headers: { "content-type": contentType },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

/** Asserts the documented ApiErrorBody shape and that nothing internal leaked. */
async function assertErrorBody(response, status, code) {
  assert.equal(response.status, status);
  assert.match(response.headers.get("content-type") ?? "", /application\/json/);
  const text = await response.text();
  const body = JSON.parse(text);
  assert.deepEqual(Object.keys(body), ["error"]);
  assert.equal(body.error.code, code);
  assert.equal(typeof body.error.message, "string");
  for (const key of Object.keys(body.error))
    assert.ok(["code", "message", "details", "requestId"].includes(key), key);
  assert.equal(body.error.requestId, response.headers.get("x-request-id"));
  assert.doesNotMatch(
    text,
    /stack|\n\s+at |\.js:\d+|node_modules/i,
    "response leaks a stack trace",
  );
  return body;
}

test("valid input succeeds", async () => {
  const response = await post(VALID);
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), VALID);
});

test("invalid input returns VALIDATION_FAILED with field details and no echoed values", async () => {
  const body = await assertErrorBody(
    await post({ email: "not-an-email", name: "", age: 7, address: { pincode: "12ab" } }),
    400,
    "VALIDATION_FAILED",
  );
  const fields = body.error.details.map((d) => d.field).sort();
  assert.deepEqual(fields, ["address.pincode", "age", "email", "name"]);
  for (const detail of body.error.details) assert.ok(detail.issues.length > 0);
  assert.doesNotMatch(JSON.stringify(body), /not-an-email|12ab/);
});

test("unknown fields are rejected, not silently dropped", async () => {
  const body = await assertErrorBody(
    await post({ ...VALID, role: "admin" }),
    400,
    "VALIDATION_FAILED",
  );
  assert.deepEqual(
    body.error.details.map((d) => d.field),
    ["role"],
  );
});

test("malformed JSON gets a generic BAD_REQUEST without parser internals", async () => {
  const response = await post('{"email": "secret-typo@example.test",');
  const body = await assertErrorBody(response, 400, "BAD_REQUEST");
  assert.doesNotMatch(JSON.stringify(body), /secret-typo|JSON|position/i);
});

test("an unexpected server error is generic and redacted", async () => {
  const response = await fetch(`${baseUrl}${ROUTE}/failure`);
  const body = await assertErrorBody(response, 500, "INTERNAL_ERROR");
  assert.doesNotMatch(JSON.stringify(body), /ECONNREFUSED|fixture-secret|postgresql/);
});

test("an unknown route uses the same error body", async () => {
  await assertErrorBody(await fetch(`${baseUrl}/v1/no-such-route`), 404, "NOT_FOUND");
});

test("the spec documents the error body on the fixture's 400 response", async () => {
  const spec = await (await fetch(`${baseUrl}/${OPENAPI_JSON_PATH}`)).json();
  const schemaRef = spec.paths[ROUTE].post.responses["400"].content["application/json"].schema.$ref;
  assert.equal(schemaRef, "#/components/schemas/ApiErrorResponse");
  const schemas = spec.components.schemas;
  assert.deepEqual(schemas.ApiErrorResponse.required, ["error"]);
  const payload = schemas[schemas.ApiErrorResponse.properties.error.$ref.split("/").pop()];
  assert.deepEqual([...payload.required].sort(), ["code", "message"]);
  assert.ok(payload.properties.code.enum.includes("VALIDATION_FAILED"));
});

test("production refuses to mount the fixture routes", async () => {
  await assert.rejects(
    createApp({ config: testConfig({ nodeEnv: "production" }), contractFixtures: true }),
    /must not be mounted/,
  );
});
