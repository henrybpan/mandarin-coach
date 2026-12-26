// Pitch tracking: YIN pitch candidates for each 10 ms frame, joined into the smoothest
// path (Viterbi). Pure functions on Float32Array PCM, so they run in the browser and in Node.

const HOP_S = 0.01;
const WIN_S = 0.05;
const FMIN = 55;
const FMAX = 500;
const ANALYSIS_SR = 16000;

const MAX_CANDIDATES = 6;
const MAX_APERIODICITY = 0.5;
const UNVOICED_COST = 0.38; // cost of calling a frame unvoiced
const SWITCH_COST = 0.12; // cost of starting or stopping voicing
const JUMP_COST = 1.6; // per octave moved between frames
const MAX_JUMP_COST = 1.2;

export function downsample(samples, sr, target = ANALYSIS_SR) {
  if (sr <= target) return { samples, sr };
  const ratio = sr / target;
  const n = Math.floor(samples.length / ratio);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * ratio), b = Math.min(samples.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = a; j < b; j++) sum += samples[j];
    out[i] = sum / Math.max(1, b - a);
  }
  return { samples: out, sr: target };
}

// YIN's normalized difference for the frame starting at `from`.
function normalizedDifference(y, from, width, tauMax) {
  const diff = new Float32Array(tauMax + 2);
  for (let tau = 1; tau <= tauMax + 1 && from + width + tau <= y.length; tau++) {
    let sum = 0;
    for (let i = from; i < from + width; i++) {
      const d = y[i] - y[i + tau];
      sum += d * d;
    }
    diff[tau] = sum;
  }
  const norm = new Float32Array(tauMax + 2);
  norm[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= tauMax + 1; tau++) {
    running += diff[tau];
    norm[tau] = running ? (diff[tau] * tau) / running : 1;
  }
  return norm;
}

function pitchCandidates(y, sr, from, width) {
  const tauMin = Math.floor(sr / FMAX), tauMax = Math.ceil(sr / FMIN);
  const norm = normalizedDifference(y, from, width, tauMax);
  const found = [];
  for (let tau = tauMin; tau <= tauMax; tau++) {
    const [l, m, r] = [norm[tau - 1], norm[tau], norm[tau + 1]];
    if (m >= MAX_APERIODICITY || m > l || m >= r) continue;
    const denom = l - 2 * m + r;
    const shift = denom ? (0.5 * (l - r)) / denom : 0;
    found.push({ f0: sr / (tau + shift), cost: Math.max(0, m) });
  }
  return found.sort((a, b) => a.cost - b.cost).slice(0, MAX_CANDIDATES);
}

function transitionCost(from, to) {
  if (!from && !to) return 0;
  if (!from || !to) return SWITCH_COST;
  return Math.min(MAX_JUMP_COST, JUMP_COST * Math.abs(Math.log2(to / from)));
}

function bestPath(frames, gate, sr) {
  const back = [];
  let prev = null;
  for (const f of frames) {
    const voiced = f.rms < gate ? [] : f.candidates.map((c) => ({ f0: c.f0, cost: c.cost + 0.02 * Math.log2(sr / c.f0 / 8) }));
    const states = [{ f0: 0, cost: UNVOICED_COST }, ...voiced];
    const steps = states.map((s) => {
      if (!prev) return { cost: s.cost, from: -1 };
      let best = Infinity, from = 0;
      prev.states.forEach((p, i) => {
        const cost = prev.costs[i] + transitionCost(p.f0, s.f0);
        if (cost < best) { best = cost; from = i; }
      });
      return { cost: best + s.cost, from };
    });
    back.push({ states, from: steps.map((s) => s.from) });
    prev = { states, costs: steps.map((s) => s.cost) };
  }
  const path = new Array(frames.length).fill(0);
  if (!prev) return path;
  let at = prev.costs.indexOf(Math.min(...prev.costs));
  for (let k = frames.length - 1; k >= 0; k--) {
    path[k] = back[k].states[at].f0;
    at = back[k].from[at];
  }
  return path;
}

function rmsAround(x, center, half) {
  let sum = 0;
  for (let i = center - half; i < center + half; i++) sum += x[i] * x[i];
  return Math.sqrt(sum / (2 * half));
}

/** PCM -> [{ t, rms, f0 }] every 10 ms; f0 is 0 where there is no voice. */
export function trackPitch(input, inputSr) {
  const { samples: x, sr } = downsample(input, inputSr);
  const { samples: y, sr: ySr } = downsample(x, sr, sr / 2); // half rate is plenty for pitch, and 4x faster
  const hop = Math.round(sr * HOP_S), win = Math.round(sr * WIN_S), half = Math.round(sr * 0.0125);
  const width = Math.round(ySr * WIN_S) - Math.ceil(ySr / FMIN);
  const count = Math.max(0, Math.floor((x.length - win) / hop) + 1);
  const frames = Array.from({ length: count }, (_, k) => {
    const start = k * hop;
    return {
      t: (start + win / 2) / sr,
      rms: rmsAround(x, start + (win >> 1), half),
      candidates: pitchCandidates(y, ySr, start >> 1, width),
    };
  });
  const peak = frames.reduce((m, f) => Math.max(m, f.rms), 0);
  const path = bestPath(frames, Math.max(peak * 0.03, 0.0015), ySr);
  return frames.map(({ t, rms }, i) => ({ t, rms, f0: path[i] }));
}

/** Pitch of one short buffer (about 50 ms), for drawing the live line. 0 when unvoiced. */
export function livePitch(buffer, inputSr) {
  const { samples, sr } = downsample(buffer, inputSr, 8000);
  const width = samples.length - Math.ceil(sr / FMIN) - 1;
  if (width < 40) return 0;
  const found = pitchCandidates(samples, sr, 0, width);
  // Prefer the shortest period among near-ties so the line doesn't drop an octave.
  const good = found.filter((c) => c.cost < 0.2 && c.cost < found[0].cost + 0.05);
  return good.length ? Math.max(...good.map((c) => c.f0)) : 0;
}
