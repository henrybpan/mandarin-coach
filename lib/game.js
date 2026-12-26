// Game layer: XP, levels, streaks with freezes, the daily goal, scenes and badges.
// Everything here is pure (no React, no storage) so it can be unit tested.
// Design notes: rewards are informational. XP pays more for quality (right tones,
// natural sentences), the streak forgives missed days, and badges mark real milestones.

const DAY_MS = 24 * 60 * 60 * 1000;
export const SCENE_GOAL = 10; // good tutor replies to master a scene
export const MAX_FREEZES = 2;
export const FREEZE_EVERY = 7; // active days per earned freeze
export const DAILY = { toneDrills: 10, tutorTurns: 15, bonusTurns: 20 };

export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function emptyGame() {
  return { xp: 0, badges: {}, sceneTurns: {}, combo: 0, bestCombo: 0, perfectDrills: 0, naturalSentences: 0 };
}

// ---------- XP ----------
export const XP = {
  review: (grade) => (grade === 1 ? 1 : 2),
  // no reward when every tone was wrong
  toneDrill: (correct, total) => (total > 0 && correct === 0 ? 0 : correct * 3 + 2 + (total > 0 && correct === total ? 5 : 0)),
  tutorTurn: ({ natural, toneRight }) => 10 + (natural ? 5 : 0) + toneRight * 2,
};

export function addXp(state, amount) {
  const game = { ...emptyGame(), ...(state.game || {}) };
  const k = dayKey();
  const day = { ...(state.days?.[k] || {}) };
  day.xp = (day.xp || 0) + amount;
  return { ...state, game: { ...game, xp: game.xp + amount }, days: { ...state.days, [k]: day } };
}

export function patchGame(state, fn) {
  const game = { ...emptyGame(), ...(state.game || {}) };
  return { ...state, game: { ...game, ...fn(game) } };
}

// ---------- Levels ----------
const RANKS = [
  [1, "新手", "Newcomer"],
  [3, "学生", "Student"],
  [6, "旅行者", "Traveler"],
  [10, "聊天高手", "Chatterbox"],
  [15, "中国通", "China hand"],
];
// Each level band asks the tutor to speak a little harder: levels change the challenge.
const TUTOR_LEVELS = [
  [1, "beginner (HSK 1)"],
  [5, "HSK 2"],
  [10, "HSK 3"],
  [15, "HSK 4"],
];

const needFor = (level) => 100 + 40 * (level - 1);

export function levelFor(xp) {
  let level = 1;
  let left = Math.max(0, xp);
  while (left >= needFor(level)) {
    left -= needFor(level);
    level += 1;
  }
  const rank = [...RANKS].reverse().find(([min]) => level >= min);
  const tutor = [...TUTOR_LEVELS].reverse().find(([min]) => level >= min);
  return { level, into: left, need: needFor(level), pct: Math.round((100 * left) / needFor(level)), zh: rank[1], title: rank[2], tutorLevel: tutor[1] };
}

// ---------- Streak (with earned freezes) ----------
const isActive = (d) => !!(d && (d.reviews || d.toneDrills || d.tutorTurns));
const parseKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d, 12); };

export function streakInfo(days = {}, now = new Date()) {
  const activeKeys = Object.keys(days).filter((k) => isActive(days[k])).sort();
  const todayK = dayKey(now);
  const out = { current: 0, best: 0, total: 0, freezes: 0, freezesUsed: 0, doneToday: isActive(days[todayK]) };
  if (!activeKeys.length) return out;
  const end = parseKey(todayK).getTime();
  for (let t = parseKey(activeKeys[0]).getTime(); t <= end + 1000; t += DAY_MS) {
    const k = dayKey(new Date(t));
    if (isActive(days[k])) {
      out.current += 1;
      out.total += 1;
      if (out.total % FREEZE_EVERY === 0) out.freezes = Math.min(MAX_FREEZES, out.freezes + 1);
      out.best = Math.max(out.best, out.current);
    } else if (k === todayK) {
      // today isn't over yet: never breaks the streak
    } else if (out.freezes > 0 && out.current > 0) {
      out.freezes -= 1;
      out.freezesUsed += 1;
    } else {
      out.current = 0;
    }
  }
  return out;
}

// ---------- Daily goal ----------
const pctOf = (n, goal) => Math.min(100, Math.round((100 * n) / goal));

export function dailyGoal(day = {}, { due = 0, fresh = 0 } = {}) {
  const reviews = day.reviews || 0;
  const left = due + fresh;
  const cardsPct = left === 0 ? 100 : pctOf(reviews, reviews + left);
  const parts = [
    { k: "cards", label: "Flashcards", pct: cardsPct, detail: left ? `${left} left` : "all caught up" },
    { k: "tones", label: "Tone drills", pct: pctOf(day.toneDrills || 0, DAILY.toneDrills), detail: `${day.toneDrills || 0} / ${DAILY.toneDrills}` },
    { k: "tutor", label: "Conversation", pct: pctOf(day.tutorTurns || 0, DAILY.tutorTurns), detail: `${day.tutorTurns || 0} / ${DAILY.tutorTurns}` },
  ];
  const pct = Math.round(parts.reduce((s, p) => s + p.pct, 0) / parts.length);
  const complete = parts.every((p) => p.pct >= 100);
  const turns = day.tutorTurns || 0;
  const bonus = complete
    ? { title: "Bonus round: 5 extra replies with Lǎoshī", n: Math.max(0, turns - DAILY.tutorTurns), goal: DAILY.bonusTurns - DAILY.tutorTurns, done: turns >= DAILY.bonusTurns }
    : null;
  return { parts, pct, complete, bonus };
}

// ---------- Scenes ----------
export function sceneProgress(sceneTurns = {}, topic) {
  const n = sceneTurns[topic] || 0;
  return { n: Math.min(n, SCENE_GOAL), goal: SCENE_GOAL, done: n >= SCENE_GOAL, pct: pctOf(n, SCENE_GOAL) };
}

// A tutor reply counts toward a scene when it was understood with at most one correction.
export const isCleanTurn = (feedback) => !!feedback && (feedback.corrections?.length || 0) <= 1;

// ---------- Tone combo ----------
export function comboAfter(combo, correct, total) {
  if (!total) return combo;
  return correct === total ? combo + 1 : 0;
}

// ---------- Badges ----------
// progress(stats) returns [current, goal]. Hidden badges stay secret until earned.
export const BADGES = [
  { id: "first-words", icon: "字", title: "First words", desc: "Learn 10 words", progress: (s) => [s.wordsLearned, 10] },
  { id: "first-chat", icon: "聊", title: "First conversation", desc: "Say something to Lǎoshī", progress: (s) => [s.tutorTurns, 1] },
  { id: "words-50", icon: "五十", title: "Fifty words", desc: "Learn 50 words", progress: (s) => [s.wordsLearned, 50] },
  { id: "week", icon: "七", title: "One good week", desc: "Practice 7 days in a row (freezes count)", progress: (s) => [s.streakBest, 7] },
  { id: "natural-10", icon: "顺", title: "Sounds natural", desc: "10 sentences Lǎoshī had nothing to improve", progress: (s) => [s.naturalSentences, 10] },
  { id: "scene-1", icon: "景", title: "Ready for real life", desc: "Master one conversation scene", progress: (s) => [s.scenesDone, 1] },
  { id: "solid-25", icon: "稳", title: "Rock solid", desc: "25 words you remember for 3+ weeks", progress: (s) => [s.solidWords, 25] },
  { id: "words-150", icon: "百", title: "HSK 1 complete", desc: "Learn all 150 starter words", progress: (s) => [s.wordsLearned, 150] },
  { id: "chat-100", icon: "谈", title: "Chatterbox", desc: "100 replies to Lǎoshī", progress: (s) => [s.tutorTurns, 100] },
  { id: "days-30", icon: "月", title: "A month of Mandarin", desc: "Practice on 30 different days", progress: (s) => [s.totalDays, 30] },
  { id: "scenes-all", icon: "行", title: "Ready to travel", desc: "Master all 7 travel scenes", progress: (s) => [s.scenesDone, 7] },
  // hidden: surprise rewards for things worth noticing
  { id: "perfect-pitch", icon: "音", title: "Perfect pitch", desc: "Every tone right in a drill", hidden: true, progress: (s) => [s.perfectDrills, 1] },
  { id: "combo-10", icon: "连", title: "Ten in a row", desc: "10 perfect tone drills in a row", hidden: true, progress: (s) => [s.bestCombo, 10] },
  { id: "family", icon: "家", title: "Grandma would be proud", desc: "Master the family scene", hidden: true, progress: (s) => [s.familyTurns, SCENE_GOAL] },
];

export function evaluateBadges(owned = {}, stats, now = Date.now()) {
  return BADGES.filter((b) => !owned[b.id]).filter((b) => { const [cur, goal] = b.progress(stats); return cur >= goal; }).map((b) => ({ ...b, at: now }));
}

// The visible badge you're closest to: the "next goal" after any win.
export function nextGoal(owned = {}, stats) {
  const open = BADGES.filter((b) => !b.hidden && !owned[b.id]).map((b) => { const [cur, goal] = b.progress(stats); return { ...b, cur: Math.min(cur, goal), goal, ratio: cur / goal }; });
  return open.sort((a, b) => b.ratio - a.ratio)[0] || null;
}

export const FREE_TALK = "Free conversation";
export const FAMILY_SCENE = "Talking with grandparents about family";

export function gameStats(state, now = new Date()) {
  const game = { ...emptyGame(), ...(state.game || {}) };
  const reads = Object.values(state.cards || {}).filter((c) => c.mode === "read" && c.state === "review");
  const days = state.days || {};
  const streak = streakInfo(days, now);
  const scenes = Object.entries(game.sceneTurns).filter(([t, n]) => t !== FREE_TALK && n >= SCENE_GOAL).length;
  return {
    wordsLearned: reads.length,
    solidWords: reads.filter((c) => c.s >= 21).length,
    tutorTurns: Object.values(days).reduce((s, d) => s + (d.tutorTurns || 0), 0),
    naturalSentences: game.naturalSentences,
    perfectDrills: game.perfectDrills,
    bestCombo: game.bestCombo,
    streakBest: streak.best,
    totalDays: streak.total,
    scenesDone: scenes,
    familyTurns: game.sceneTurns[FAMILY_SCENE] || 0,
  };
}

// Unlocks any newly earned badges. Called after every state change.
export function withBadges(state, now = Date.now()) {
  const owned = state.game?.badges || {};
  const fresh = evaluateBadges(owned, gameStats(state), now);
  if (!fresh.length) return state;
  return patchGame(state, (g) => ({ badges: { ...g.badges, ...Object.fromEntries(fresh.map((b) => [b.id, now])) } }));
}
