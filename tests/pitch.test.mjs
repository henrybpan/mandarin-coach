import test from "node:test";
import assert from "node:assert/strict";
import { analyzeTones, trackPitch } from "../lib/pitch.js";

const SR = 48000;
const ST = (base, st) => base * Math.pow(2, st / 12);

// Contours in semitones relative to speaker mid, sampled over the syllable.
const SHAPES = {
  1: (x) => 4,
  2: (x) => -0.5 + 5 * x * x,
  3: (x) => -2 - 3 * Math.sin(Math.PI * Math.min(1, x * 1.2)) - (x > 0.8 ? -10 * (x - 0.8) : 0),
  4: (x) => 5 - 9.5 * x,
};

// Synthesize a voice-like harmonic signal: syllables with given tones, optional gaps.
function synth(tones, { mid = 120, dur = 0.26, gap = 0.06, noise = 0.003 } = {}) {
  const parts = [];
  let phase = 0;
  parts.push(new Float32Array(Math.round(SR * 0.15)));
  for (const tone of tones) {
    const n = Math.round(SR * dur);
    const buf = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = i / n;
      const f0 = ST(mid, SHAPES[tone](x));
      phase += (2 * Math.PI * f0) / SR;
      const env = Math.sin(Math.PI * x) ** 0.6;
      let s = 0;
      for (let h = 1; h <= 6; h++) s += Math.sin(phase * h) / h;
      buf[i] = 0.25 * env * s + noise * (Math.random() * 2 - 1);
    }
    parts.push(buf);
    if (gap) parts.push(new Float32Array(Math.round(SR * gap)));
  }
  parts.push(new Float32Array(Math.round(SR * 0.15)));
  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Float32Array(total);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

test("tracks a steady 200 Hz tone", () => {
  const n = SR / 2, buf = new Float32Array(n);
  for (let i = 0; i < n; i++) buf[i] = 0.3 * Math.sin((2 * Math.PI * 200 * i) / SR) + 0.1 * Math.sin((4 * Math.PI * 200 * i) / SR);
  const f = trackPitch(buf, SR).filter((x) => x.f0);
  const med = f.map((x) => x.f0).sort((a, b) => a - b)[f.length >> 1];
  assert.ok(Math.abs(med - 200) < 3, `median ${med}`);
});

for (const [label, tones, opts] of [
  ["four tones with pauses (male)", [1, 2, 3, 4], { mid: 120 }],
  ["four tones with pauses (female)", [4, 3, 2, 1], { mid: 220 }],
  ["connected speech, no pauses", [3, 4, 1, 2, 4], { mid: 140, gap: 0 }],
  ["tone pairs", [2, 4, 4, 2, 1, 3], { mid: 180, gap: 0.03 }],
]) {
  test(`classifies ${label}`, () => {
    const audio = synth(tones, opts);
    const expected = tones.map((tone, i) => ({ char: String(i), tone }));
    const res = analyzeTones(audio, SR, expected);
    assert.ok(res.ok);
    const got = res.results.map((r) => r.detected);
    const correct = got.filter((t, i) => t === tones[i]).length;
    assert.ok(correct >= tones.length - (opts.gap === 0 ? 1 : 0), `expected ${tones} got ${got}`);
  });
}

test("flags a wrong tone", () => {
  const audio = synth([4], { mid: 130 });
  const res = analyzeTones(audio, SR, [{ char: "好", tone: 3 }], null);
  assert.equal(res.results[0].detected, 4);
  assert.equal(res.results[0].verdict, "wrong");
});
