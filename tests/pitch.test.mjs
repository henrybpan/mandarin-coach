import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyzeTones, trackPitch, verdictFor, templateFor } from "../lib/pitch.js";
import { livePitch } from "../lib/tone/track.js";
import { syllables } from "../lib/pinyin.js";

const SR = 16000;
const recording = (name) => {
  const b = readFileSync(new URL(`./fixtures/${name}.s16`, import.meta.url));
  return Float32Array.from({ length: b.length >> 1 }, (_, i) => b.readInt16LE(i * 2) / 32768);
};
const tone = (hz, seconds, sr = 48000) => Float32Array.from({ length: seconds * sr }, (_, i) => 0.3 * Math.sin((2 * Math.PI * hz * i) / sr) + 0.1 * Math.sin((4 * Math.PI * hz * i) / sr));
const detect = (name, expected) => analyzeTones(recording(name), SR, expected).results.map((r) => r.detected);

test("tracks a steady pitch from low male to high female voices", () => {
  for (const hz of [70, 120, 200, 380]) {
    const f = trackPitch(tone(hz, 0.5), 48000).filter((x) => x.f0).map((x) => x.f0).sort((a, b) => a - b);
    assert.ok(Math.abs(f[f.length >> 1] - hz) < hz * 0.02, `${hz} Hz read as ${f[f.length >> 1]}`);
  }
});

test("the live line reads the same pitch from one short buffer", () => {
  for (const hz of [90, 220]) assert.ok(Math.abs(livePitch(tone(hz, 0.05), 48000) - hz) < hz * 0.03);
  assert.equal(livePitch(new Float32Array(2048), 48000), 0);
});

for (const t of [1, 2, 3, 4]) {
  test(`hears a native speaker's tone ${t}`, () => assert.deepEqual(detect(`ma${t}`, [{ char: "妈", base: "ma", tone: t }]), [t]));
}

for (const [file, word] of [["xuexi", "学习"], ["zaijian", "再见"], ["tushuguan", "图书馆"]]) {
  test(`never marks a native speaker's ${word} wrong`, () => {
    const res = analyzeTones(recording(file), SR, syllables(word));
    assert.ok(res.ok);
    assert.deepEqual(res.results.filter((r) => r.verdict === "wrong"), []);
  });
}

test("flags a clearly wrong tone and says which one it heard", () => {
  const [r] = analyzeTones(recording("ma4"), SR, [{ char: "马", base: "ma", tone: 3 }]).results;
  assert.equal(r.verdict, "wrong");
  assert.equal(r.detected, 4);
});

test("verdicts are cautious: only a confident mismatch is wrong", () => {
  assert.equal(verdictFor(3, [0.01, 0.02, 0.02, 0.95]).verdict, "wrong");
  assert.equal(verdictFor(3, [0.05, 0.35, 0.1, 0.5]).verdict, "unsure");
  assert.equal(verdictFor(3, [0.05, 0.6, 0.3, 0.05]).verdict, "ok");
  assert.equal(verdictFor(0, [0, 0, 0, 1]).verdict, "neutral");
  assert.equal(verdictFor(2, null).verdict, "missing");
});

test("silence and too-short recordings ask for another try instead of judging", () => {
  assert.equal(analyzeTones(new Float32Array(SR), SR, syllables("你好")).ok, false);
  assert.equal(analyzeTones(recording("ma1"), SR, syllables("我可以问你一个问题吗")).ok, false);
});

test("every tone has a shape to draw and neutral has none", () => {
  for (const t of [1, 2, 3, 4]) assert.equal(templateFor(t).length, 7);
  assert.equal(templateFor(0), null);
});
