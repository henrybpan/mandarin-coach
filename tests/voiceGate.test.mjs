import test from "node:test";
import assert from "node:assert/strict";
import { newGate, stepGate, GATE } from "../lib/voiceGate.js";

// levels: [[ms, rms], ...] played back in 25 ms ticks
function run(levels, maxMs) {
  let g = newGate(), t = 0;
  for (const [ms, rms] of levels) for (let e = t + ms; t < e; t += 25) { g = stepGate(g, { t, rms }, maxMs); if (g.phase === "done") return { ...g, endedAt: t }; }
  return g;
}

test("stops by itself shortly after you finish", () => {
  const g = run([[500, 0.002], [900, 0.1], [3000, 0.002]]);
  assert.equal(g.phase, "done");
  assert.equal(g.onset, 500);
  assert.ok(g.endedAt <= 1400 + GATE.silenceMs + 50);
});
test("a short pause between words doesn't cut you off", () => assert.equal(run([[200, 0.002], [400, 0.1], [500, 0.002], [400, 0.1]]).phase, "speaking"));
test("a click isn't speech", () => assert.equal(run([[200, 0.002], [50, 0.2], [1500, 0.002]]).phase, "waiting"));
test("gives up when nobody speaks, with no onset", () => {
  const g = run([[GATE.giveUpMs + 500, 0.002]]);
  assert.equal(g.phase, "done");
  assert.equal(g.onset, null);
});
test("a noisy room still ends", () => assert.equal(run([[400, 0.02], [800, 0.2], [2000, 0.02]]).phase, "done"));
test("never runs past the limit", () => assert.equal(run([[100, 0.002], [5000, 0.1]], 2000).phase, "done"));
