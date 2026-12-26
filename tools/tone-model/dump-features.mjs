// Labelled recordings -> training rows for train.py, using the app's own pitch tracker and aligner.
// usage: node tools/tone-model/dump-features.mjs manifest.json features.json
// manifest: [{ "file": "a.s16", "text": "你好", "speaker": "yuetan", "synthetic": false }], audio is 16 kHz mono signed 16-bit.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { trackPitch } from "../../lib/tone/track.js";
import { alignSyllables } from "../../lib/tone/align.js";
import { featureRows } from "../../lib/tone/classify.js";
import { syllables } from "../../lib/pinyin.js";

const [manifestPath, outPath] = process.argv.slice(2);
if (!manifestPath || !outPath) throw new Error("usage: dump-features.mjs manifest.json features.json");

const load = (file) => {
  const b = readFileSync(resolve(dirname(manifestPath), file));
  return Float32Array.from({ length: b.length >> 1 }, (_, i) => b.readInt16LE(i * 2) / 32768);
};

const rows = JSON.parse(readFileSync(manifestPath, "utf8")).flatMap(({ file, text, speaker, synthetic = false }) => {
  const expected = syllables(text);
  const frames = trackPitch(load(file), 16000);
  const segments = alignSyllables(frames, expected);
  if (!segments) return [];
  return featureRows(frames, segments).flatMap((x, i) => (x && expected[i].tone ? [{ x, tone: expected[i].tone, text, speaker, synthetic }] : []));
});
writeFileSync(outPath, JSON.stringify(rows));
console.log(`${rows.length} syllables`);
