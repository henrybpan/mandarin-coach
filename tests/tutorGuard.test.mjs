import test from "node:test";
import assert from "node:assert/strict";
import { validateTutorRequest, rateLimit, checkPasscode } from "../lib/tutorGuard.js";

test("rejects non-objects, long history and empty non-start turns", () => {
  assert.equal(validateTutorRequest(null).ok, false);
  assert.equal(validateTutorRequest({ history: Array(41).fill({ role: "user", content: "x" }), text: "hi" }).ok, false);
  assert.equal(validateTutorRequest({ text: "  " }).ok, false);
  assert.equal(validateTutorRequest({ text: "x".repeat(1001) }).ok, false);
});

test("accepts a start turn and cleans history and tone report", () => {
  const r = validateTutorRequest({ start: true, history: [{ role: "system", content: "evil" }, { role: "user", content: "你好" }], toneReport: [{ char: "好", tone: 3, detected: "4", verdict: "wrong" }] });
  assert.equal(r.ok, true);
  assert.deepEqual(r.data.history, [{ role: "user", content: "你好" }]);
  assert.equal(r.data.toneReport[0].detected, null);
  assert.equal(r.data.topic, "daily life");
});

test("rate limit allows 20 per minute per key", () => {
  for (let i = 0; i < 20; i++) assert.equal(rateLimit("a", 1000 + i), true);
  assert.equal(rateLimit("a", 2000), false);
  assert.equal(rateLimit("b", 2000), true);
  assert.equal(rateLimit("a", 1000 + 61_000), true);
});

test("passcode is optional and compared exactly", () => {
  assert.equal(checkPasscode(undefined, ""), true);
  assert.equal(checkPasscode("abc", "abc"), true);
  assert.equal(checkPasscode("abd", "abc"), false);
  assert.equal(checkPasscode(null, "abc"), false);
});
