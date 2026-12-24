// Pitch tracking (YIN) + syllable segmentation + Mandarin tone classification.
// Pure functions on Float32Array PCM so they run in the browser and in Node tests.

const HOP_S = 0.01; // 10 ms
const WIN_S = 0.04; // 40 ms
const FMIN = 70;
const FMAX = 450;

export function downsample(samples, sr, target = 16000) {
  if (sr <= target) return { samples, sr };
  const ratio = sr / target;
  const n = Math.floor(samples.length / ratio);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * ratio), b = Math.min(samples.length, Math.floor((i + 1) * ratio));
    let s = 0;
    for (let j = a; j < b; j++) s += samples[j];
    out[i] = s / Math.max(1, b - a);
  }
  return { samples: out, sr: target };
}

// YIN fundamental frequency estimate for one frame. Returns [f0 Hz or 0, aperiodicity].
function yin(frame, sr, threshold = 0.15) {
  const tauMin = Math.floor(sr / FMAX), tauMax = Math.min(Math.floor(sr / FMIN), frame.length >> 1);
  const W = frame.length - tauMax;
  const d = new Float32Array(tauMax + 1);
  for (let tau = 1; tau <= tauMax; tau++) {
    let s = 0;
    for (let i = 0; i < W; i++) {
      const x = frame[i] - frame[i + tau];
      s += x * x;
    }
    d[tau] = s;
  }
  // cumulative mean normalized difference
  const cmnd = new Float32Array(tauMax + 1);
  cmnd[0] = 1;
  let run = 0;
  for (let tau = 1; tau <= tauMax; tau++) {
    run += d[tau];
    cmnd[tau] = run ? (d[tau] * tau) / run : 1;
  }
  let best = -1;
  for (let tau = tauMin; tau <= tauMax; tau++) {
    if (cmnd[tau] < threshold) {
      while (tau + 1 <= tauMax && cmnd[tau + 1] < cmnd[tau]) tau++;
      best = tau;
      break;
    }
  }
  if (best < 0) return [0, 1];
  // parabolic interpolation
  const a = cmnd[best - 1] ?? cmnd[best], b = cmnd[best], c = cmnd[best + 1] ?? cmnd[best];
  const denom = a - 2 * b + c;
  const shift = denom ? (0.5 * (a - c)) / denom : 0;
  return [sr / (best + shift), b];
}

export function trackPitch(input, inputSr) {
  const { samples, sr } = downsample(input, inputSr);
  const hop = Math.round(sr * HOP_S), win = Math.round(sr * WIN_S);
  const frames = [];
  let peak = 0;
  for (let start = 0; start + win <= samples.length; start += hop) {
    const frame = samples.subarray(start, start + win);
    let e = 0;
    for (let i = 0; i < frame.length; i++) e += frame[i] * frame[i];
    const rms = Math.sqrt(e / frame.length);
    peak = Math.max(peak, rms);
    frames.push({ t: start / sr, rms, frame });
  }
  const gate = Math.max(peak * 0.08, 0.003);
  const out = frames.map(({ t, rms, frame }) => {
    if (rms < gate) return { t, rms, f0: 0 };
    const [f0, ap] = yin(frame, sr);
    return { t, rms, f0: ap < 0.3 ? f0 : 0 };
  });
  return fixOctaves(medianSmooth(out));
}

function medianSmooth(frames, k = 2) {
  return frames.map((f, i) => {
    if (!f.f0) return f;
    const vals = [];
    for (let j = i - k; j <= i + k; j++) if (frames[j]?.f0) vals.push(frames[j].f0);
    vals.sort((a, b) => a - b);
    return { ...f, f0: vals[vals.length >> 1] };
  });
}

// Fold octave jumps (halving/doubling errors) back toward the utterance median.
function fixOctaves(frames) {
  const voiced = frames.filter((f) => f.f0).map((f) => f.f0).sort((a, b) => a - b);
  if (!voiced.length) return frames;
  const med = voiced[voiced.length >> 1];
  return frames.map((f) => {
    if (!f.f0) return f;
    let x = f.f0;
    while (x > med * 1.8) x /= 2;
    while (x < med / 1.8) x *= 2;
    return { ...f, f0: x };
  });
}

export const semitones = (hz, ref = 100) => 12 * Math.log2(hz / ref);

// Split voiced frames into exactly n syllable-sized segments.
export function segment(frames, n) {
  let segs = [];
  let cur = null, gap = 0;
  frames.forEach((f, i) => {
    if (f.f0) {
      if (!cur) cur = { a: i, b: i };
      cur.b = i;
      gap = 0;
    } else if (cur && ++gap > 3) {
      segs.push(cur);
      cur = null;
    }
  });
  if (cur) segs.push(cur);
  segs = segs.filter((s) => s.b - s.a >= 4); // drop blips under ~50 ms
  if (!segs.length || !n) return [];
  while (segs.length > n) {
    // merge across the smallest gap
    let k = 0, best = Infinity;
    for (let i = 0; i < segs.length - 1; i++) {
      const g = segs[i + 1].a - segs[i].b;
      if (g < best) { best = g; k = i; }
    }
    segs.splice(k, 2, { a: segs[k].a, b: segs[k + 1].b });
  }
  while (segs.length < n) {
    // split the longest segment at its weakest point (syllable boundaries dip in energy)
    let k = 0;
    segs.forEach((s, i) => { if (s.b - s.a > segs[k].b - segs[k].a) k = i; });
    const s = segs[k];
    if (s.b - s.a < 8) break;
    const lo = s.a + Math.floor((s.b - s.a) * 0.25), hi = s.a + Math.ceil((s.b - s.a) * 0.75);
    let cut = Math.floor((s.a + s.b) / 2), minE = Infinity;
    for (let i = lo; i <= hi; i++) if (frames[i].rms < minE) { minE = frames[i].rms; cut = i; }
    segs.splice(k, 1, { a: s.a, b: cut - 1 }, { a: cut + 1, b: s.b });
  }
  return segs;
}

function resample(vals, m = 7) {
  if (!vals.length) return [];
  return Array.from({ length: m }, (_, i) => {
    const x = (i / (m - 1)) * (vals.length - 1);
    const lo = Math.floor(x), hi = Math.ceil(x);
    return vals[lo] + (vals[hi] - vals[lo]) * (x - lo);
  });
}

// Tone templates in semitones relative to the speaker's middle pitch (Chao 5-level scale).
const T = {
  1: [[4.5, 4.5, 4.5, 4.5, 4.5, 4.5, 4.5]],
  2: [[0, -0.3, 0, 1, 2.3, 3.6, 4.5]],
  3: [[-2, -3.5, -4.5, -5, -4.5, -3, -0.5], [-2, -3, -4, -4.8, -5, -5, -5]], // full 214 and half-third 21
  4: [[5, 4.5, 3, 1, -1, -3, -4.5]],
};

export const templateFor = (tone) => (T[tone] ? T[tone][0] : null);

const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

function distance(c, t, scale, levelWeight) {
  const ts = t.map((x) => x * scale);
  const mc = mean(c), mt = mean(ts);
  const shape = mean(c.map((x, i) => Math.abs(x - mc - (ts[i] - mt))));
  return shape + levelWeight * Math.abs(mc - mt);
}

export function classifyContour(contour, { scale = 1, levelWeight = 0.35 } = {}) {
  const c = resample(contour);
  const dists = {};
  for (const tone of [1, 2, 3, 4]) dists[tone] = Math.min(...T[tone].map((t) => distance(c, t, scale, levelWeight)));
  const ranked = Object.entries(dists).sort((a, b) => a[1] - b[1]);
  const weights = ranked.map(([, d]) => Math.exp(-d / 1.2));
  const total = weights.reduce((s, x) => s + x, 0);
  return { tone: Number(ranked[0][0]), confidence: weights[0] / total, dists };
}

// Full analysis: PCM + expected syllables -> per-syllable tone verdicts.
// expected: [{char, tone}] (tone 0 = neutral). refMid: speaker's usual median in semitones (optional).
export function analyzeTones(samples, sr, expected, refMid = null) {
  const frames = trackPitch(samples, sr);
  const voiced = frames.filter((f) => f.f0).map((f) => semitones(f.f0)).sort((a, b) => a - b);
  if (voiced.length < 5) return { ok: false, reason: "No clear voice detected. Speak a bit louder or closer to the mic.", frames, results: [] };
  const uttMid = voiced[voiced.length >> 1];
  const n = expected.length || 1;
  // Short clips have no internal reference for pitch height, so lean on the calibrated voice mid.
  const mid = n >= 3 || refMid == null ? uttMid : refMid;
  const spread = voiced[Math.floor(voiced.length * 0.9)] - voiced[Math.floor(voiced.length * 0.1)];
  const scale = n >= 3 ? Math.min(1.2, Math.max(0.5, spread / 9)) : 0.8;
  const levelWeight = n >= 3 || refMid != null ? 0.35 : 0;
  const segs = segment(frames, n);
  const results = expected.map((syl, i) => {
    const s = segs[i];
    if (!s) return { ...syl, detected: null, confidence: 0, verdict: "missing", contour: [] };
    const contour = [];
    for (let k = s.a; k <= s.b; k++) if (frames[k].f0) contour.push(semitones(frames[k].f0) - mid);
    // trim onset/offset transitions
    const trim = Math.floor(contour.length * 0.12);
    const core = contour.slice(trim, contour.length - trim || undefined);
    if (core.length < 3) return { ...syl, detected: null, confidence: 0, verdict: "missing", contour, t0: frames[s.a].t, t1: frames[s.b].t };
    const { tone, confidence } = classifyContour(core, { scale, levelWeight });
    let verdict = "ok";
    if (syl.tone === 0) verdict = "neutral";
    else if (tone !== syl.tone) verdict = confidence > 0.45 ? "wrong" : "unsure";
    return { ...syl, detected: tone, confidence, verdict, contour, t0: frames[s.a].t, t1: frames[s.b].t };
  });
  return { ok: true, frames, mid, uttMid, results, segmentsFound: segs.length };
}
