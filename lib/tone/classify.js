// Turns aligned syllables into tone probabilities with a small neural net.
import { WEIGHTS } from "./weights.js";

const POINTS = 8;
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
export const semitones = (hz, ref = 100) => 12 * Math.log2(hz / ref);

// A syllable's pitch curve at 8 evenly spaced points, ignoring its quiet edges.
function contourOf(frames, st, { a, b }) {
  const peak = frames.slice(a, b).reduce((m, f) => Math.max(m, f.rms), 0);
  const pts = [];
  for (let i = a; i < b; i++) if (st[i] !== null && frames[i].rms > peak * 0.08) pts.push([i, st[i]]);
  if (pts.length < 3) return null;
  const x0 = pts[0][0], x1 = pts[pts.length - 1][0];
  const curve = Array.from({ length: POINTS }, (_, k) => {
    const x = x0 + ((x1 - x0) * k) / (POINTS - 1);
    const j = Math.max(0, pts.findIndex((p) => p[0] >= x));
    const p = pts[Math.max(0, j - 1)], r = pts[j];
    return r[0] === p[0] ? r[1] : p[1] + ((r[1] - p[1]) * (x - p[0])) / (r[0] - p[0]);
  });
  return { curve, voicedShare: pts.length / (b - a), frames: b - a };
}

function rowFor(contours, i, { mid, range, medianFrames }) {
  const s = contours[i], prev = contours[i - 1], next = contours[i + 1];
  if (!s) return null;
  const c = s.curve, m = mean(c), last = c[POINTS - 1];
  return [
    ...c.map((v) => (v - m) / 4),
    (m - mid) / 4,
    (last - c[0]) / 6,
    (Math.max(...c) - Math.min(...c)) / 6,
    s.voicedShare,
    Math.log(s.frames / medianFrames),
    s.frames / 30,
    range / 12,
    ...(prev ? [(c[0] - prev.curve[POINTS - 1]) / 6, (m - mean(prev.curve)) / 6, 1] : [0, 0, 0]),
    ...(next ? [(next.curve[0] - last) / 6, (mean(next.curve) - m) / 6, 1] : [0, 0, 0]),
  ];
}

function softmax(z) {
  const top = Math.max(...z);
  const e = z.map((x) => Math.exp(x - top));
  const sum = e.reduce((s, x) => s + x, 0);
  return e.map((x) => x / sum);
}

const layer = (w, b, x) => w.map((row, i) => row.reduce((s, v, j) => s + v * x[j], b[i]));

/** Feature row -> probability of tones 1-4. */
export function toneProbabilities(row) {
  const x = row.map((v, i) => (v - WEIGHTS.mean[i]) / WEIGHTS.scale[i]);
  const votes = WEIGHTS.nets.map((n) => softmax(layer(n.w2, n.b2, layer(n.w1, n.b1, x).map((v) => Math.max(0, v)))));
  return [0, 1, 2, 3].map((t) => mean(votes.map((v) => v[t])));
}

function measure(frames, segments) {
  const st = frames.map((f) => (f.f0 ? semitones(f.f0) : null));
  const sorted = st.slice(segments[0].a, segments[segments.length - 1].b).filter((v) => v !== null).sort((x, y) => x - y);
  const q = (p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
  const lengths = segments.map((s) => s.b - s.a).sort((x, y) => x - y);
  const stats = { mid: (q(0.1) + q(0.9)) / 2, range: Math.max(3, q(0.95) - q(0.05)), medianFrames: lengths[lengths.length >> 1] };
  const contours = segments.map((s) => contourOf(frames, st, s));
  return { mid: stats.mid, contours, rows: contours.map((_, i) => rowFor(contours, i, stats)) };
}

/** One feature row per syllable (null where there was no voice). Training uses this too. */
export const featureRows = (frames, segments) => measure(frames, segments).rows;

/** Frames + segments -> { mid, syllables: [{ probs, contour } | null] }. Contours are semitones around the speaker's middle. */
export function describeSyllables(frames, segments) {
  const { mid, contours, rows } = measure(frames, segments);
  return { mid, syllables: contours.map((c, i) => c && { probs: toneProbabilities(rows[i]), contour: c.curve.map((v) => v - mid) }) };
}
