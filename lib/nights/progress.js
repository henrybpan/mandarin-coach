// What you remember. A word counts only when you said it yourself, without being shown it.
import { NIGHTS, wordsFor } from "./story.js";

const DAY_MS = 86_400_000;
const SAME_NIGHT_MS = 12 * 3_600_000;
export const GAPS = [1, 3, 7, 16, 35]; // days until a word comes back
export const MAX_TURNS = 10;

/** turns: [{ heard, helped, understood }]. Words you were given that turn don't count as remembered. */
export function wordsSaid(turns, words) {
  const own = turns.filter((t) => !t.helped && t.understood !== "no").map((t) => t.heard || "");
  return words.filter((w) => own.some((h) => (w.said ? w.said.test(h) : h.includes(w.zh))));
}

export function dueWords(dating, nightId, now = Date.now()) {
  const reach = new Set(wordsFor(nightId).map((w) => w.zh));
  return Object.entries(dating.words || {})
    .filter(([zh, w]) => reach.has(zh) && w.due <= now)
    .sort((a, b) => a[1].due - b[1].due)
    .map(([zh]) => zh);
}

export const nextNight = (dating) => NIGHTS.find((n) => !dating.nights?.[n.id]?.won) || null;

function review(word, remembered, now) {
  // a rematch or the table on the same night can't move a word twice: only sleeping on it counts
  if (word && now - word.at < SAME_NIGHT_MS) return { ...word, said: word.said + (remembered ? 1 : 0) };
  const box = remembered ? Math.min(GAPS.length - 1, (word?.box ?? -1) + 1) : 0;
  return { box, due: now + GAPS[box] * DAY_MS, at: now, said: (word?.said || 0) + (remembered ? 1 : 0) };
}

/** After a night: tonight's words, and any that were due, are rescheduled by whether you used them. */
export function settleNight(dating, { night, turns, won, think }, now = Date.now()) {
  const own = NIGHTS.find((n) => n.id === night).words;
  const due = new Set(dueWords(dating, night, now));
  const tested = [...own, ...wordsFor(night).filter((w) => due.has(w.zh) && !own.includes(w))];
  const said = new Set(wordsSaid(turns, tested).map((w) => w.zh));
  const before = dating.nights?.[night] || { runs: 0 };
  return {
    ...dating,
    words: { ...dating.words, ...Object.fromEntries(tested.map((w) => [w.zh, review(dating.words?.[w.zh], said.has(w.zh), now)])) },
    nights: {
      ...dating.nights,
      [night]: { ...before, runs: before.runs + 1, won: before.won || (won ? now : null), think: quickest(before.think, think), last: now },
    },
  };
}

/** The faster of two times, or null when neither was measured. */
export const quickest = (a, b) => (a && b ? Math.min(a, b) : a || b || null);

/** Typical seconds of silence before you answered. This is what gets shorter as you get fluent. */
export function thinkTime(turns) {
  const all = turns.map((t) => t.think).filter((t) => t > 0).sort((a, b) => a - b);
  return all.length ? Math.round(all[all.length >> 1] / 100) / 10 : null;
}

/** Things to say better, newest last, without repeats. */
export function fixesFrom(turns) {
  const seen = new Set();
  return turns.filter((t) => t.better && !seen.has(t.better.zh) && seen.add(t.better.zh)).map((t) => ({ said: t.heard, ...t.better })).slice(-4);
}

/** How a turn moves whatever is about to take her away (see moveThreat in dating/engine). */
export function outcomeOf({ understood, helped, again }) {
  if (understood === "yes") return { outcome: "clean", kind: "bold", attempt: helped ? 2 : 1 };
  return { outcome: again ? "miss" : "ask", kind: "bold", attempt: 1 };
}
