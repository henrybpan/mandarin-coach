import test from "node:test";
import assert from "node:assert/strict";
import { RATE, toBase64, toWav } from "../lib/wav.js";
import { newGate, stepGate } from "../lib/voiceGate.js";
import { herVoice, Refused, wakeAll } from "../lib/nights/voices.js";

test("a recording becomes a 16 kHz WAV that starts just before you spoke", () => {
  const samples = Float32Array.from({ length: 96_000 }, (_, i) => (i < 48_000 ? 0 : 2));
  const wav = toWav(samples, 48_000, { onset: 1000 });
  const view = new DataView(wav.buffer);
  assert.equal(Buffer.from(wav.slice(0, 4)).toString(), "RIFF");
  assert.equal(view.getUint32(24, true), RATE);
  assert.equal(view.getUint32(40, true), 1.25 * RATE * 2);
  assert.equal(view.getInt16(44, true), 0);
  assert.equal(view.getInt16(wav.length - 2, true), 32767, "too loud is clipped, not wrapped");
  assert.equal(toBase64(wav), Buffer.from(wav).toString("base64"));
});

test("you can pause to think in the middle of a sentence", () => {
  const talk = (opts) => {
    let g = newGate();
    for (let t = 0; t <= 2500; t += 25) g = stepGate(g, { t, rms: (t > 200 && t < 700) || t > 1800 ? 0.2 : 0.001 }, 9000, opts);
    return g.phase;
  };
  assert.equal(talk(), "done");
  assert.equal(talk({ silenceMs: 1400 }), "speaking");
});

test("her voice falls through to the next source and leaves a refused one alone", async () => {
  wakeAll();
  let asked = 0;
  const refused = { name: "a", make: async () => { asked += 1; throw new Refused("429"); } };
  const good = { name: "b", make: async (text, style) => `${text}|${style.includes("slow")}` };
  assert.equal(await herVoice("你好", "slow", [refused, good], 0), "你好|true");
  await herVoice("你好", "talk", [refused, good], 1000);
  assert.equal(asked, 1);
  assert.equal(await herVoice("你好", "talk", [refused], 1000), null);
  await herVoice("你好", "talk", [refused], 11 * 60_000);
  assert.equal(asked, 2, "tried again later");
});
