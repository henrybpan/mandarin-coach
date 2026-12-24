import test from "node:test";
import assert from "node:assert/strict";
import { mergeStates, forSync } from "../lib/merge.js";

const card = (id, last, reps) => ({ id, hanzi: id, last, reps, state: reps ? "review" : "new", s: 1 });
const base = () => ({
  cards: { a: card("a", 0, 0), b: card("b", 0, 0) },
  settings: { level: "HSK 1", speechRate: 0.85 },
  days: { "2026-12-09": { reviews: 5, xp: 10 } },
  toneLog: [{ t: 1, correct: 1, total: 1 }],
  voice: [200],
  chat: { topic: "x", messages: [] },
  game: { xp: 100, badges: { "first-chat": 5 }, sceneTurns: { s: 2 }, combo: 0, bestCombo: 3, perfectDrills: 1, naturalSentences: 4 },
});

test("counters earned on both devices since the last sync add up", () => {
  const b = base();
  const local = { ...b, game: { ...b.game, xp: 130, sceneTurns: { s: 3 } }, days: { "2026-12-09": { reviews: 8, xp: 40 } } };
  const remote = { ...b, game: { ...b.game, xp: 120, sceneTurns: { s: 4, t: 1 } }, days: { "2026-12-09": { reviews: 6, xp: 30 }, "2026-12-10": { reviews: 1 } } };
  const m = mergeStates(b, local, remote);
  assert.equal(m.game.xp, 150); // 120 + (130 - 100)
  assert.deepEqual(m.game.sceneTurns, { s: 5, t: 1 });
  assert.equal(m.days["2026-12-09"].reviews, 9);
  assert.equal(m.days["2026-12-09"].xp, 60);
  assert.equal(m.days["2026-12-10"].reviews, 1);
});

test("the most recently reviewed version of each card wins", () => {
  const b = base();
  const local = { ...b, cards: { ...b.cards, a: card("a", 50, 2) } };
  const remote = { ...b, cards: { ...b.cards, a: card("a", 40, 3), b: card("b", 60, 1), c: card("c", 1, 0) } };
  const m = mergeStates(b, local, remote);
  assert.equal(m.cards.a.last, 50);
  assert.equal(m.cards.b.last, 60);
  assert.ok(m.cards.c);
});

test("badges unite keeping the earliest date; best combo takes the max", () => {
  const b = base();
  const local = { ...b, game: { ...b.game, badges: { "first-chat": 5, "week": 9 }, bestCombo: 7 } };
  const remote = { ...b, game: { ...b.game, badges: { "first-chat": 3, "words-50": 8 }, bestCombo: 4 } };
  const m = mergeStates(b, local, remote);
  assert.deepEqual(m.game.badges, { "first-chat": 3, week: 9, "words-50": 8 });
  assert.equal(m.game.bestCombo, 7);
});

test("settings and chat: local wins only if changed since last sync", () => {
  const b = base();
  const remote = { ...b, settings: { ...b.settings, level: "HSK 2" } };
  assert.equal(mergeStates(b, b, remote).settings.level, "HSK 2");
  const local = { ...b, settings: { ...b.settings, speechRate: 0.7 } };
  assert.equal(mergeStates(b, local, remote).settings.speechRate, 0.7);
});

test("a fresh device (no base) adopts remote settings and keeps its own progress", () => {
  const b = base();
  const fresh = { ...b, settings: { level: "default" }, game: { ...b.game, xp: 5, badges: {} }, days: {}, chat: { topic: "y", messages: [] } };
  const m = mergeStates(null, fresh, b);
  assert.equal(m.settings.level, "HSK 1");
  assert.equal(m.game.xp, 105);
  assert.equal(m.chat.topic, "x");
});

test("tone log and voice samples unite without duplicates", () => {
  const b = base();
  const local = { ...b, toneLog: [...b.toneLog, { t: 3, correct: 1, total: 2 }], voice: [200, 210] };
  const remote = { ...b, toneLog: [...b.toneLog, { t: 2, correct: 2, total: 2 }], voice: [200, 190] };
  const m = mergeStates(b, local, remote);
  assert.deepEqual(m.toneLog.map((x) => x.t), [1, 2, 3]);
  assert.equal(m.voice.length, 3);
});

test("no remote yet: local is the result", () => {
  const b = base();
  assert.deepEqual(mergeStates(null, b, null), b);
});

test("forSync drops device-only audio links and the passcode", () => {
  const s = { ...base(), settings: { level: "x", tutorPasscode: "secret" }, chat: { topic: "x", messages: [{ role: "user", text: "hi", audioUrl: "blob:abc" }] } };
  assert.equal(forSync(s).chat.messages[0].audioUrl, undefined);
  assert.equal(forSync(s).settings.tutorPasscode, undefined);
  assert.equal(s.settings.tutorPasscode, "secret");
  assert.equal(s.chat.messages[0].audioUrl, "blob:abc"); // original untouched
});
