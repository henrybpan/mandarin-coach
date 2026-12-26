// Tone checking: recording + expected syllables -> a verdict for each syllable.
// The model was tuned on native speakers so that correct tones are almost never marked wrong;
// when it isn't sure it says "unsure", and nothing in the app may punish that.
import { trackPitch } from "./tone/track.js";
import { alignSyllables } from "./tone/align.js";
import { describeSyllables, semitones } from "./tone/classify.js";

export { trackPitch, semitones };

export const VERDICT = { maxExpected: 0.05, minHeard: 0.6, plausible: 0.25 };
const MIN_SYLLABLE_S = 0.07;

// Ideal tone shapes in semitones around the speaker's middle pitch, for drawing.
const SHAPES = {
  1: [4.5, 4.5, 4.5, 4.5, 4.5, 4.5, 4.5],
  2: [0, -0.3, 0, 1, 2.3, 3.6, 4.5],
  3: [-2, -3.5, -4.5, -5, -4.5, -3, -0.5],
  4: [5, 4.5, 3, 1, -1, -3, -4.5],
};
export const templateFor = (tone) => SHAPES[tone] || null;

export function verdictFor(expectedTone, probs) {
  if (!probs) return { detected: null, confidence: 0, verdict: "missing" };
  const confidence = Math.max(...probs);
  const detected = probs.indexOf(confidence) + 1;
  if (!expectedTone) return { detected, confidence, verdict: "neutral" };
  const p = probs[expectedTone - 1];
  if (detected === expectedTone || p >= VERDICT.plausible) return { detected, confidence, verdict: "ok" };
  const sure = p < VERDICT.maxExpected && confidence > VERDICT.minHeard;
  return { detected, confidence, verdict: sure ? "wrong" : "unsure" };
}

/** Score for a line. Syllables the checker isn't sure about don't count either way. */
export function tally(results) {
  const counted = results.filter((r) => ["ok", "wrong", "missing"].includes(r.verdict));
  return { correct: counted.filter((r) => r.verdict === "ok").length, total: counted.length };
}

const failed = (reason, frames) => ({ ok: false, reason, frames, results: [] });

/** expected: [{ char, base, tone }], where tone 0 is neutral. */
export function analyzeTones(samples, sr, expected) {
  const frames = trackPitch(samples, sr);
  const voiced = frames.filter((f) => f.f0).map((f) => semitones(f.f0)).sort((a, b) => a - b);
  if (voiced.length < 5) return failed("No clear voice detected. Speak a bit louder or closer to the mic.", frames);
  const segments = alignSyllables(frames, expected);
  const seconds = segments ? frames[segments[segments.length - 1].b - 1].t - frames[segments[0].a].t : 0;
  if (!segments || seconds < expected.length * MIN_SYLLABLE_S) return failed("That was too short to hear every syllable. Say the whole line.", frames);
  const { mid, syllables } = describeSyllables(frames, segments);
  const results = expected.map((syl, i) => ({
    ...syl,
    ...verdictFor(syl.tone, syllables[i]?.probs),
    probs: syllables[i]?.probs || null,
    contour: syllables[i]?.contour || [],
    t0: frames[segments[i].a].t,
    t1: frames[segments[i].b - 1].t,
  }));
  return { ok: true, frames, mid, uttMid: voiced[voiced.length >> 1], results, segmentsFound: segments.length };
}
