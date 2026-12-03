import assert from "node:assert/strict";
import { test } from "node:test";
import { refundAmount } from "./refund.mjs";

test("a full refund inside seven days", () => {
  assert.equal(refundAmount(49_900, 3), 49_900);
});
