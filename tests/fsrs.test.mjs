import test from "node:test";
import assert from "node:assert/strict";
import { schedule, newCardState, retrievability, intervalDays } from "../lib/fsrs.js";
const DAY = 864e5;
test("R is 0.9 when elapsed equals stability", () => assert.ok(Math.abs(retrievability(10, 10) - 0.9) < 1e-9));
test("interval equals stability at 90% retention", () => assert.equal(intervalDays(10, 0.9), 10));
test("good answers grow intervals; a lapse shrinks stability", () => {
  let c = newCardState(), now = 0;
  c = schedule(c, 3, now); assert.equal(c.state, "learning");
  now += 10 * 6e4; c = schedule(c, 3, now); assert.equal(c.state, "review");
  const gaps = [];
  for (let i = 0; i < 4; i++) { now = c.due; const prev = c.due; c = schedule(c, 3, now); gaps.push((c.due - now) / DAY); }
  for (let i = 1; i < gaps.length; i++) assert.ok(gaps[i] > gaps[i - 1], `gaps ${gaps}`);
  const s = c.s; now = c.due; c = schedule(c, 1, now);
  assert.equal(c.state, "relearning"); assert.ok(c.s < s); assert.equal(c.lapses, 1);
});
test("easy on a new card graduates immediately", () => {
  const c = schedule(newCardState(), 4, 0);
  assert.equal(c.state, "review"); assert.ok(c.due >= 7 * DAY);
});
