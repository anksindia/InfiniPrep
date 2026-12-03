// Unit tests for server configuration validation. No services needed.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ConfigError, readServerConfig } from "../dist/server.js";

const VALID = {
  NODE_ENV: "development",
  CORS_ALLOWED_ORIGINS: "http://localhost:3000",
  DATABASE_URL: "postgresql://infiniprep:infiniprep_dev_only@127.0.0.1:5432/infiniprep",
  REDIS_URL: "redis://:infiniprep_dev_only@127.0.0.1:6380",
  STORAGE_ENDPOINT: "http://127.0.0.1:9000",
  STORAGE_ACCESS_KEY: "infiniprep_dev_only",
  STORAGE_SECRET_KEY: "infiniprep_dev_only_secret",
  STORAGE_BUCKET: "infiniprep-private",
  SEARCH_URL: "http://127.0.0.1:7700",
  SEARCH_API_KEY: "infiniprep_dev_only_master_key",
  MAIL_SMTP_HOST: "127.0.0.1",
  MAIL_SMTP_PORT: "1025",
};

function problemsFor(env) {
  try {
    readServerConfig(env);
  } catch (error) {
    assert.ok(error instanceof ConfigError);
    return { problems: error.problems, message: error.message };
  }
  assert.fail("expected a ConfigError");
}

test("the example values parse, with documented defaults", () => {
  const config = readServerConfig(VALID);
  assert.equal(config.apiPort, 3001);
  assert.equal(config.database.poolMax, 10);
  assert.deepEqual(config.rateLimit, { limit: 120, windowSeconds: 60 });
  assert.deepEqual(config.logging, { level: "info", pretty: false });
  assert.deepEqual(config.cors.allowedOrigins, ["http://localhost:3000"]);
});

test("a missing required value is named", () => {
  const { problems } = problemsFor({ ...VALID, SEARCH_API_KEY: "" });
  assert.deepEqual(problems, ["SEARCH_API_KEY is required but missing or empty"]);
});

test("errors never include the offending value", () => {
  const { message } = problemsFor({
    ...VALID,
    DATABASE_URL: "mysql://admin:TopSecret-Xy9@db/prod",
    PORT: "secret-port",
  });
  assert.match(message, /DATABASE_URL must use postgres:\/\/ or postgresql:\/\//);
  assert.match(message, /PORT must be a whole number from 1 to 65535/);
  assert.doesNotMatch(message, /TopSecret|secret-port|admin/);
});

test("bounds are enforced", () => {
  const { problems } = problemsFor({ ...VALID, DATABASE_POOL_MAX: "0", RATE_LIMIT_MAX: "1.5" });
  assert.deepEqual(problems.sort(), [
    "DATABASE_POOL_MAX must be a whole number from 1 to 100",
    "RATE_LIMIT_MAX must be a whole number from 1 to 100000",
  ]);
});

test("CORS origins must be bare origins", () => {
  for (const value of [
    "http://localhost:3000/",
    "https://a.example/path",
    "ftp://a.example",
    "*",
  ]) {
    const { problems } = problemsFor({ ...VALID, CORS_ALLOWED_ORIGINS: value });
    assert.equal(problems.length, 1, value);
    assert.match(problems[0], /^CORS_ALLOWED_ORIGINS must be a comma-separated list of origins/);
  }
  const config = readServerConfig({
    ...VALID,
    CORS_ALLOWED_ORIGINS: "https://a.example, https://b.example",
  });
  assert.deepEqual(config.cors.allowedOrigins, ["https://a.example", "https://b.example"]);
});

test("production rejects placeholder secrets and pretty logs", () => {
  const { problems } = problemsFor({ ...VALID, NODE_ENV: "production", LOG_PRETTY: "true" });
  assert.deepEqual(problems.sort(), [
    "DATABASE_URL still holds a development placeholder in production",
    "LOG_PRETTY must be false in production",
    "REDIS_URL still holds a development placeholder in production",
    "SEARCH_API_KEY still holds a development placeholder in production",
    "STORAGE_ACCESS_KEY still holds a development placeholder in production",
    "STORAGE_SECRET_KEY still holds a development placeholder in production",
  ]);
});

test("enumerations and booleans are validated", () => {
  const { problems } = problemsFor({
    ...VALID,
    NODE_ENV: "staging",
    LOG_LEVEL: "loud",
    LOG_PRETTY: "yes",
  });
  assert.deepEqual(problems.sort(), [
    "LOG_LEVEL must be one of fatal, error, warn, info, debug, trace, silent",
    "LOG_PRETTY must be true or false",
    "NODE_ENV must be development, test or production",
  ]);
});
