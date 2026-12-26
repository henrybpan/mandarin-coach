// Splits an utterance into one segment per expected syllable. Knowing whether a syllable
// starts with a voiceless consonant (sh, t, q…) tells us to look for a break in the voice there;
// otherwise we look for a dip in loudness.

const VOICELESS = /^(b|p|d|t|g|k|h|j|q|x|zh|ch|sh|z|c|s|f)/;
const MIN_FRAMES = 4; // 40 ms

function speechSpan(frames) {
  const peak = frames.reduce((m, f) => Math.max(m, f.rms), 0);
  const voiced = frames.map((f) => f.f0 > 0 && f.rms > peak * 0.05);
  let a = -1, b = -1;
  for (let i = 0; i < frames.length; ) {
    if (!voiced[i]) { i++; continue; }
    let j = i;
    while (j < frames.length && voiced[j]) j++;
    if (j - i >= MIN_FRAMES) { if (a < 0) a = i; b = j; } // shorter runs are clicks
    i = j;
  }
  return a < 0 ? null : { a, b };
}

// How far loudness dips at each frame compared with the 120 ms on either side.
function loudnessDips(frames, a, b) {
  const log = frames.map((f) => Math.log(f.rms + 1e-5));
  const smooth = log.map((_, i) => {
    const near = log.slice(Math.max(0, i - 1), i + 2);
    return near.reduce((s, x) => s + x, 0) / near.length;
  });
  return frames.map((_, i) => {
    if (i < a || i > b) return 0;
    let left = -1e9, right = -1e9;
    for (let k = 1; k <= 12; k++) {
      if (i - k >= 0) left = Math.max(left, smooth[i - k]);
      if (i + k < smooth.length) right = Math.max(right, smooth[i + k]);
    }
    return Math.min(2.5, Math.max(0, Math.min(left, right) - smooth[i]));
  });
}

/** frames + [{ base, tone }] -> [{ a, b }] frame ranges, or null if there isn't enough voice. */
export function alignSyllables(frames, syllables) {
  const span = speechSpan(frames);
  const n = syllables.length;
  if (!span || !n) return null;
  const { a, b } = span, len = b - a;
  if (len < n * MIN_FRAMES) return null;

  const dips = loudnessDips(frames, a, b);
  const unvoiced = (i) => (frames[i]?.f0 ? 0 : 1);
  const pitchMove = (i) => {
    const p = frames[i - 2]?.f0, q = frames[i + 2]?.f0;
    return p && q ? Math.min(1, Math.abs(12 * Math.log2(q / p)) / 4) : 0;
  };
  const boundary = (i, next) =>
    VOICELESS.test(next.base || "") ? 1.3 * unvoiced(i) + 0.7 * dips[i] : -0.5 * unvoiced(i) + 1.2 * dips[i] + 0.3 * pitchMove(i);

  const weights = syllables.map((s, i) => (s.tone === 0 ? 0.7 : 1) * (i === n - 1 ? 1.15 : 1));
  const total = weights.reduce((s, w) => s + w, 0);
  const duration = (d, i) => -1.1 * (Math.log(d / ((len * weights[i]) / total)) / 0.45) ** 2;

  const layers = [new Map([[a, { score: 0, from: null }]])];
  for (let k = 0; k < n; k++) {
    const ends = k === n - 1 ? [b] : Array.from({ length: len }, (_, i) => a + i + 1);
    const layer = new Map();
    for (const end of ends) {
      let best = -Infinity, from = null;
      for (const [start, prev] of layers[k]) {
        if (end - start < MIN_FRAMES) continue;
        const score = prev.score + duration(end - start, k) + (k < n - 1 ? boundary(end, syllables[k + 1]) : 0);
        if (score > best) { best = score; from = start; }
      }
      if (from !== null) layer.set(end, { score: best, from });
    }
    layers.push(layer);
  }
  if (!layers[n].has(b)) return null;
  const out = [];
  for (let k = n, end = b; k > 0; k--) {
    const start = layers[k].get(end).from;
    out.unshift({ a: start, b: end });
    end = start;
  }
  return out;
}
