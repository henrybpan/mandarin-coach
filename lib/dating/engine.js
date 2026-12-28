// Rules of a date: what she heard, how much she likes it, how close the rival is, and which tones come back later.
// Pure: no React, no storage. An "unsure" reading never costs anything.

const DAY_MS = 24 * 60 * 60 * 1000;
export const MAX_ATTEMPTS = 3;
export const WIN_AT = 60;
const POINTS = { bold: [17, 9, 5], safe: [9, 5, 3] };
export const REVIEW_DAYS = [1, 3, 7]; // when a missed line comes back; after the last one it's settled

export const CUES = {
  1: "Start high and stay there, like holding one note.",
  2: "Slide up, like asking “huh?”",
  3: "Drop low and stay down, almost a growl.",
  4: "Start high and drop hard, like a firm “No!”",
};

const SANDHI_CUE = "It's written low, but it slides up when another low tone comes right after.";

/** The one thing to change about a syllable. Third tones that turn into second tones get their own hint. */
export const cueFor = ({ tone, written }) => (written === 3 && tone === 2 ? SANDHI_CUE : CUES[tone]);

export const emptyDating = () => ({ people: {}, grudges: {}, nights: {}, words: {} });
export const datingOf = (state) => ({ ...emptyDating(), ...(state?.dating || {}) });

const MIN_HEARD = 0.6;

// The trap whose other word fits what was said, among trap syllables with the given verdict.
function findSlip(line, results, verdict) {
  return (line.slips || []).find((slip) =>
    slip.at.some((i) => results[i]?.verdict === verdict && slip.heard.reduce((s, t) => s + results[i].probs[t - 1], 0) >= MIN_HEARD)
  );
}

/**
 * analysis from analyzeTones -> { outcome, slip, missed }
 * unheard: too little voice, or the trap word itself was swallowed. ask: it might have been the other word,
 * so she checks. Neither costs a try. asked: she already checked once on this line, so now you get the
 * benefit of the doubt.
 */
export function judgeLine(line, analysis, { asked = false } = {}) {
  const results = (analysis?.ok ? analysis.results : []).map((r, index) => ({ ...r, index }));
  const lost = results.filter((r) => r.verdict === "missing");
  const traps = (line.slips || []).flatMap((s) => s.at);
  if (!results.length || lost.length * 2 >= results.length || lost.some((r) => traps.includes(r.index))) return { outcome: "unheard", slip: null, missed: [] };
  const missed = results.filter((r) => r.verdict === "wrong");
  const slip = findSlip(line, results, "wrong");
  if (slip) return { outcome: "slip", slip, missed: results.filter((r) => slip.at.includes(r.index)) };
  const maybe = asked ? null : findSlip(line, results, "unsure");
  if (maybe) return { outcome: "ask", slip: maybe, missed: results.filter((r) => maybe.at.includes(r.index)) };
  const allowed = Math.floor(results.length / 4); // one stray tone doesn't sink a longer sentence
  return { outcome: missed.length > allowed ? "miss" : "clean", slip: null, missed };
}

/** Interest earned by a clean line. attempt starts at 1; rushed retries earn less. */
export function interestFor(kind, attempt) {
  return POINTS[kind]?.[attempt - 1] || 0;
}

export const addInterest = (now, gain) => Math.min(100, now + gain);

/**
 * Something that takes her away in `limit` steps: Kevin walking over, or the bottle running out.
 * Every wrong word is a step. If it backs off, a clean bold line on the first try undoes one.
 */
export function moveThreat(step, { outcome, kind, attempt }, { limit, backsOff }) {
  if (outcome === "slip" || outcome === "miss") return Math.min(limit, step + 1);
  if (backsOff && outcome === "clean" && kind === "bold" && attempt === 1) return Math.max(0, step - 1);
  return step;
}

/** How many of them you've won over at least once. */
export const pulled = (dating) => Object.values(dating.people).filter((p) => p.wins > 0).length;

const reviewIn = (now, box) => now + REVIEW_DAYS[box] * DAY_MS;

const withMisses = (grudges, person, plays, now) =>
  plays
    .filter((p) => !p.clean || p.attempts > 1)
    .reduce((all, p) => ({ ...all, [p.lineId]: { lineId: p.lineId, person, heard: p.heard || "", box: 0, due: reviewIn(now, 0), at: now } }), grudges);

/**
 * Applies a finished (or abandoned) session.
 * plays: [{ lineId, kind, attempts, clean, heard }] where heard is what she thought you said.
 */
export function settleDate(dating, { person, plays, interest, finished, sniped = false }, now = Date.now()) {
  const won = finished && !sniped && interest >= WIN_AT;
  const before = dating.people[person] || { dates: 0, wins: 0, best: 0 };
  return {
    dating: {
      ...dating,
      people: finished
        ? { ...dating.people, [person]: { dates: before.dates + 1, wins: before.wins + (won ? 1 : 0), best: Math.max(before.best, interest), last: now, lastWon: won } }
        : dating.people,
      grudges: withMisses(dating.grudges, person, plays, now),
    },
    won,
  };
}

/** After crashing the table: the date already counts as a loss, so getting her back only adds the win. */
export function settleTable(dating, { person, plays, won }, now = Date.now()) {
  const before = dating.people[person] || { dates: 1, wins: 0, best: 0 };
  return {
    ...dating,
    people: won ? { ...dating.people, [person]: { ...before, wins: before.wins + 1, last: now, lastWon: true } } : dating.people,
    grudges: withMisses(dating.grudges, person, plays, now),
  };
}

/** Grudges she is ready to bring up again, oldest first. Settled ones stay on record with due: null. */
export function dueGrudges(dating, person, now = Date.now()) {
  return Object.values(dating.grudges).filter((g) => g.person === person && g.due !== null && g.due <= now).sort((a, b) => a.due - b.due);
}

export const openGrudges = (dating, person) => Object.values(dating.grudges).filter((g) => g.person === person && g.due !== null);

/** After retrying old misses: clean first try moves it further out, anything else starts over. */
export function settleMakeup(dating, plays, now = Date.now()) {
  const grudges = plays.reduce((all, p) => {
    const g = all[p.lineId];
    if (!g) return all;
    const good = p.clean && p.attempts === 1;
    const box = good ? g.box + 1 : 0;
    const settled = box >= REVIEW_DAYS.length;
    return { ...all, [p.lineId]: { ...g, box, at: now, due: settled ? null : reviewIn(now, box) } };
  }, dating.grudges);
  return { dating: { ...dating, grudges } };
}
