import test from "node:test";
import assert from "node:assert/strict";
import { runWithFallback, modelList, DEFAULT_MODELS } from "../lib/modelChain.js";

test("uses env list when given, defaults otherwise", () => {
  assert.deepEqual(modelList(" a, b ,,"), ["a", "b"]);
  assert.deepEqual(modelList(""), DEFAULT_MODELS);
});

test("returns the first model that answers", async () => {
  const r = await runWithFallback(["a", "b"], async (m) => `hi from ${m}`);
  assert.equal(r.model, "a");
  assert.equal(r.text, "hi from a");
});

test("skips busy and slow models", async () => {
  const gen = (m, signal) => {
    if (m === "busy") return Promise.reject(new Error("503 high demand"));
    if (m === "slow") return new Promise((res) => { const t = setTimeout(() => res("late"), 1000); signal.addEventListener("abort", () => clearTimeout(t)); });
    return Promise.resolve("ok");
  };
  const r = await runWithFallback(["busy", "slow", "good"], gen, { timeoutMs: 50 });
  assert.equal(r.model, "good");
  assert.equal(r.failures.length, 2);
});

test("throws with every failure when all models fail", async () => {
  await assert.rejects(runWithFallback(["x", "y"], () => Promise.reject(new Error("nope"))), /All models failed: x \(nope\); y \(nope\)/);
});
