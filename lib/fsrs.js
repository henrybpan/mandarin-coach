// FSRS-5 spaced repetition scheduler (same model Anki uses since 23.10).
// Ratings: 1 = Again, 2 = Hard, 3 = Good, 4 = Easy.

export const DEFAULT_W = [
  0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575,
  0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621,
];

const DECAY = -0.5;
const FACTOR = 19 / 81; // makes R = 0.9 when t = S
const MIN = 60 * 1000;
const DAY = 24 * 60 * MIN;

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

export function retrievability(elapsedDays, stability) {
  return Math.pow(1 + (FACTOR * elapsedDays) / stability, DECAY);
}

export function intervalDays(stability, retention = 0.9, maxDays = 36500) {
  const raw = (stability / FACTOR) * (Math.pow(retention, 1 / DECAY) - 1);
  return clamp(Math.round(raw), 1, maxDays);
}

const initStability = (g, w) => Math.max(w[g - 1], 0.1);
const initDifficulty = (g, w) => clamp(w[4] - Math.exp(w[5] * (g - 1)) + 1, 1, 10);

function nextDifficulty(d, g, w) {
  const delta = -w[6] * (g - 3);
  const dPrime = d + (delta * (10 - d)) / 9; // linear damping
  const reverted = w[7] * initDifficulty(4, w) + (1 - w[7]) * dPrime; // mean reversion
  return clamp(reverted, 1, 10);
}

function recallStability(d, s, r, g, w) {
  const hard = g === 2 ? w[15] : 1;
  const easy = g === 4 ? w[16] : 1;
  return (
    s *
    (Math.exp(w[8]) * (11 - d) * Math.pow(s, -w[9]) * (Math.exp(w[10] * (1 - r)) - 1) * hard * easy + 1)
  );
}

function forgetStability(d, s, r, w) {
  const sf = w[11] * Math.pow(d, -w[12]) * (Math.pow(s + 1, w[13]) - 1) * Math.exp(w[14] * (1 - r));
  return Math.min(sf, s);
}

const shortTermStability = (s, g, w) => s * Math.exp(w[17] * (g - 3 + w[18]));

export function newCardState() {
  return { state: "new", due: 0, s: 0, d: 0, reps: 0, lapses: 0, last: 0 };
}

// Returns the updated scheduling state for a card after a rating.
export function schedule(card, g, now = Date.now(), opts = {}) {
  const w = opts.w || DEFAULT_W;
  const retention = opts.retention || 0.9;
  const c = { ...card, reps: card.reps + 1 };

  if (card.state === "new") {
    c.s = initStability(g, w);
    c.d = initDifficulty(g, w);
    if (g === 1) Object.assign(c, { state: "learning", due: now + 1 * MIN });
    else if (g === 2) Object.assign(c, { state: "learning", due: now + 6 * MIN });
    else if (g === 3) Object.assign(c, { state: "learning", due: now + 10 * MIN });
    else Object.assign(c, { state: "review", due: now + intervalDays(c.s, retention) * DAY });
  } else if (card.state === "learning" || card.state === "relearning") {
    c.s = Math.max(shortTermStability(card.s, g, w), 0.1);
    c.d = nextDifficulty(card.d, g, w);
    if (g === 1) c.due = now + 1 * MIN;
    else if (g === 2) c.due = now + 6 * MIN;
    else Object.assign(c, { state: "review", due: now + intervalDays(c.s, retention) * DAY });
  } else {
    const elapsed = Math.max(0, (now - card.last) / DAY);
    const r = retrievability(elapsed, card.s);
    c.d = nextDifficulty(card.d, g, w);
    if (g === 1) {
      c.s = forgetStability(card.d, card.s, r, w);
      c.lapses = card.lapses + 1;
      Object.assign(c, { state: "relearning", due: now + 10 * MIN });
    } else {
      c.s = recallStability(card.d, card.s, r, g, w);
      c.due = now + intervalDays(c.s, retention) * DAY;
    }
  }
  c.last = now;
  return c;
}

// Human-readable preview of the next interval for each button.
export function previewIntervals(card, now = Date.now(), opts = {}) {
  const out = {};
  for (const g of [1, 2, 3, 4]) {
    const ms = schedule(card, g, now, opts).due - now;
    out[g] = ms < 60 * MIN ? `${Math.max(1, Math.round(ms / MIN))}m` : ms < DAY ? `${Math.round(ms / 3600000)}h` : `${Math.round(ms / DAY)}d`;
  }
  return out;
}
