import test from "node:test";
import assert from "node:assert/strict";
import { XP, levelFor, streakInfo, dailyGoal, evaluateBadges, BADGES, sceneProgress, SCENE_GOAL, comboAfter } from "../lib/game.js";

const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const daysAgo = (n, now) => { const d = new Date(now); d.setDate(d.getDate() - n); return key(d); };
const NOW = new Date(2026, 11, 9, 12);

test("XP rewards quality: correct tones and natural sentences pay more", () => {
  assert.equal(XP.review(3), 2);
  assert.equal(XP.review(1), 1);
  assert.equal(XP.toneDrill(3, 4), 3 * 3 + 2);
  assert.equal(XP.toneDrill(4, 4), 4 * 3 + 2 + 5); // perfect bonus
  assert.equal(XP.toneDrill(0, 4), 0); // all wrong earns nothing
  assert.equal(XP.tutorTurn({ natural: true, toneRight: 2 }), 10 + 5 + 4);
  assert.equal(XP.tutorTurn({ natural: false, toneRight: 0 }), 10);
});

test("levels start at 1, grow, and report progress to the next level", () => {
  const l0 = levelFor(0);
  assert.equal(l0.level, 1);
  assert.equal(l0.into, 0);
  assert.ok(l0.need > 0);
  const l2 = levelFor(l0.need);
  assert.equal(l2.level, 2);
  assert.ok(levelFor(100000).level > 10);
  // each level needs at least as much XP as the one before
  let prevNeed = 0;
  for (let xp = 0, i = 0; i < 15; i++) { const l = levelFor(xp); assert.ok(l.need >= prevNeed); prevNeed = l.need; xp += l.need; }
});

test("streak counts consecutive active days and today not done yet does not break it", () => {
  const days = { [daysAgo(1, NOW)]: { reviews: 3 }, [daysAgo(2, NOW)]: { toneDrills: 1 } };
  const s = streakInfo(days, NOW);
  assert.equal(s.current, 2);
  assert.equal(s.total, 2);
  assert.equal(s.doneToday, false);
});

test("a freeze is earned every 7 active days and covers a missed day", () => {
  const days = {};
  for (let i = 9; i >= 3; i--) days[daysAgo(i, NOW)] = { reviews: 1 }; // 7 days active
  // day 2 missed, day 1 + today active
  days[daysAgo(1, NOW)] = { reviews: 1 };
  days[daysAgo(0, NOW)] = { reviews: 1 };
  const s = streakInfo(days, NOW);
  assert.equal(s.current, 9);
  assert.equal(s.freezesUsed, 1);
  assert.equal(s.freezes, 0);
});

test("without a freeze a gap starts a fresh streak but total days are kept", () => {
  const days = { [daysAgo(5, NOW)]: { reviews: 1 }, [daysAgo(4, NOW)]: { reviews: 1 }, [daysAgo(1, NOW)]: { reviews: 1 } };
  const s = streakInfo(days, NOW);
  assert.equal(s.current, 1);
  assert.equal(s.total, 3);
  assert.equal(s.best, 2);
});

test("freezes cap at 2", () => {
  const days = {};
  for (let i = 30; i >= 0; i--) days[daysAgo(i, NOW)] = { reviews: 1 };
  assert.equal(streakInfo(days, NOW).freezes, 2);
});

test("daily goal ring adds up three parts and offers a bonus round when full", () => {
  const g0 = dailyGoal({}, { due: 5, fresh: 5 });
  assert.equal(g0.pct, 0);
  assert.equal(g0.complete, false);
  const g = dailyGoal({ reviews: 20, toneDrills: 10, tutorTurns: 15 }, { due: 0, fresh: 0 });
  assert.equal(g.pct, 100);
  assert.equal(g.complete, true);
  assert.ok(g.bonus);
});

test("cards part counts as done when the queue is empty and something was reviewed", () => {
  const g = dailyGoal({ reviews: 4 }, { due: 0, fresh: 0 });
  assert.equal(g.parts[0].pct, 100);
});

test("badges unlock once and only new ones are returned", () => {
  const stats = { wordsLearned: 10, solidWords: 0, perfectDrills: 1, naturalSentences: 0, tutorTurns: 1, streakBest: 1, totalDays: 1, scenesDone: 0, familyTurns: 0 };
  const first = evaluateBadges({}, stats, 1000);
  const ids = first.map((b) => b.id);
  assert.ok(ids.includes("first-words"));
  assert.ok(ids.includes("first-chat"));
  assert.ok(ids.includes("perfect-pitch"));
  const owned = Object.fromEntries(first.map((b) => [b.id, 1000]));
  assert.equal(evaluateBadges(owned, stats, 2000).length, 0);
  assert.ok(BADGES.every((b) => b.title && b.desc && typeof b.progress === "function"));
});

test("scene progress counts good turns per topic up to the goal", () => {
  const p = sceneProgress({ "Ordering food at a restaurant": 3 }, "Ordering food at a restaurant");
  assert.equal(p.n, 3);
  assert.equal(p.done, false);
  assert.equal(sceneProgress({ x: SCENE_GOAL + 4 }, "x").done, true);
  assert.equal(sceneProgress({}, "y").n, 0);
});

test("tone combo grows on all-right drills and resets otherwise", () => {
  assert.equal(comboAfter(0, 4, 4), 1);
  assert.equal(comboAfter(3, 2, 2), 4);
  assert.equal(comboAfter(5, 3, 4), 0);
  assert.equal(comboAfter(5, 0, 0), 5); // nothing scored: unchanged
});
