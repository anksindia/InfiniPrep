// Structured request logging: trace a request by ID and check credentials never
// reach the logs. Run after `pnpm build`; needs the local Redis.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { captureLogs, startApp, testConfig } from "./support.mjs";

const SECRETS = /secret-(bearer|cookie|query|password|otp|api-key)|fixture-secret/;

let app;
let baseUrl;
let logs;

before(async () => {
  logs = captureLogs();
  ({ app, baseUrl } = await startApp({
    config: testConfig({ logging: { level: "info", pretty: false } }),
    contractFixtures: true,
    logDestination: logs.stream,
  }));
});

after(async () => {
  await app?.close();
});

/** Log lines for one request; waits for the completion line, which lands after the response. */
async function linesFor(requestId) {
  for (let i = 0; i < 50; i++) {
    const lines = logs.lines.filter((line) => line.req?.id === requestId);
    if (lines.some((line) => line.msg === "request completed" || line.msg === "request errored")) {
      return lines;
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  assert.fail(`no completion log for ${requestId}`);
}

test("a request is traceable by its ID, and credential-like fields are redacted", async () => {
  const requestId = "trace-021-sign-in";
  const response = await fetch(
    `${baseUrl}/v1/contract-fixtures/sign-in?token=secret-query-1&page=2`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-request-id": requestId,
        authorization: "Bearer secret-bearer-1",
        cookie: "session=secret-cookie-1",
        "x-api-key": "secret-api-key-1",
      },
      body: JSON.stringify({
        email: "student@example.test",
        password: "secret-password-1",
        otp: "secret-otp-1",
      }),
    },
  );
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("x-request-id"), requestId);

  const lines = await linesFor(requestId);
  const appLine = lines.find((line) => line.context === "ContractFixture");
  assert.ok(appLine, "the application log line carries the request ID");
  assert.equal(appLine.msg, "Fixture sign-in attempt");
  assert.equal(appLine.signIn.email, "student@example.test");
  assert.equal(appLine.signIn.password, "[REDACTED]");
  assert.equal(appLine.signIn.otp, "[REDACTED]");

  const completed = lines.find((line) => line.msg === "request completed");
  assert.equal(completed.level, 30);
  assert.equal(completed.res.statusCode, 204);
  assert.equal(typeof completed.responseTime, "number");
  assert.equal(completed.req.method, "POST");
  assert.equal(completed.req.url, "/v1/contract-fixtures/sign-in?token=[REDACTED]&page=2");
  assert.equal(completed.req.headers, undefined, "headers are not logged wholesale");

  assert.doesNotMatch(JSON.stringify(logs.lines), SECRETS);
});

test("a server error is logged under its request ID with secrets scrubbed from message and stack", async () => {
  const response = await fetch(`${baseUrl}/v1/contract-fixtures/failure`);
  assert.equal(response.status, 500);
  const requestId = response.headers.get("x-request-id");
  assert.match(requestId, /^[0-9a-f-]{36}$/, "a fresh UUID is assigned");
  assert.equal((await response.json()).error.requestId, requestId);

  const lines = await linesFor(requestId);
  const errorLine = lines.find((line) => line.context === "ApiExceptionFilter");
  assert.ok(errorLine, "the exception is logged with the request ID");
  assert.equal(errorLine.level, 50);
  assert.match(errorLine.err.message, /postgresql:\/\/infiniprep:\[REDACTED\]@db:5432/);
  assert.match(errorLine.err.stack, /ContractFixtureController/);
  assert.equal(lines.find((line) => line.msg === "request errored").level, 50);
  assert.doesNotMatch(JSON.stringify(logs.lines), SECRETS);
});

test("an unsafe incoming request ID is replaced", async () => {
  const response = await fetch(`${baseUrl}/v1/status`, {
    headers: { "x-request-id": "bad id {}" },
  });
  assert.match(response.headers.get("x-request-id"), /^[0-9a-f-]{36}$/);
});

test("a body rejected before routing is still traced", async () => {
  const response = await fetch(`${baseUrl}/v1/contract-fixtures`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-request-id": "trace-021-bad-json" },
    body: '{"password": "secret-password-2",',
  });
  assert.equal(response.status, 400);
  assert.equal(response.headers.get("x-request-id"), "trace-021-bad-json");
  assert.equal((await response.json()).error.requestId, "trace-021-bad-json");
  const completed = (await linesFor("trace-021-bad-json")).find(
    (l) => l.msg === "request completed",
  );
  assert.equal(completed.level, 40);
  assert.doesNotMatch(JSON.stringify(logs.lines), /secret-password-2/);
});
