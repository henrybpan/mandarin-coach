// Local persistence in the browser (localStorage). Export/import JSON for backup.
import { newCardState } from "./fsrs";
import { HSK1 } from "./deck";
import { emptyGame } from "./game";
import { emptyDating } from "./dating/engine.js";

const KEY = "mandarin-coach-v1";

export const DEFAULT_SETTINGS = { newPerDay: 10, retention: 0.9, level: "beginner (HSK 1)", speechRate: 0.85, tutorPasscode: "" };

export function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function seedCards() {
  const cards = {};
  HSK1.forEach((w, i) => {
    for (const mode of ["read", "listen"]) {
      const id = `hsk1-${i}-${mode}`;
      cards[id] = { id, hanzi: w.hanzi, pinyin: w.pinyin, english: w.english, mode, source: "HSK 1", order: i * 2 + (mode === "listen" ? 1 : 0), ...newCardState() };
    }
  });
  return cards;
}

export function emptyState() {
  return { cards: seedCards(), settings: { ...DEFAULT_SETTINGS }, days: {}, toneLog: [], chats: [], game: emptyGame(), dating: emptyDating() };
}

export function load() {
  if (typeof window === "undefined") return emptyState();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyState();
    const s = JSON.parse(raw);
    return { ...emptyState(), ...s, settings: { ...DEFAULT_SETTINGS, ...(s.settings || {}) }, game: { ...emptyGame(), ...(s.game || {}) }, dating: { ...emptyDating(), ...(s.dating || {}) } };
  } catch {
    return emptyState();
  }
}

export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    console.error("Could not save progress", e);
  }
}

// Per-day activity log used for streaks and the daily session.
export function bumpDay(state, field, amount = 1) {
  const k = todayKey();
  const day = { reviews: 0, newCards: 0, toneDrills: 0, tutorTurns: 0, seconds: 0, ...(state.days[k] || {}) };
  day[field] = (day[field] || 0) + amount;
  return { ...state, days: { ...state.days, [k]: day } };
}

export function streak(state) {
  let n = 0;
  const d = new Date();
  const active = (k) => {
    const x = state.days[k];
    return x && (x.reviews || x.toneDrills || x.tutorTurns);
  };
  if (!active(todayKey(d))) d.setDate(d.getDate() - 1); // today not done yet doesn't break the streak
  while (active(todayKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function dueCards(state, now = Date.now()) {
  const all = Object.values(state.cards);
  const due = all.filter((c) => c.state !== "new" && c.due <= now).sort((a, b) => a.due - b.due);
  const introduced = state.days[todayKey()]?.newCards || 0;
  const room = Math.max(0, state.settings.newPerDay - introduced);
  const fresh = all.filter((c) => c.state === "new").sort((a, b) => a.order - b.order).slice(0, room);
  return { due, fresh };
}

export function addCard(state, { hanzi, pinyin, english, source = "Tutor" }) {
  if (!hanzi) return state;
  const exists = Object.values(state.cards).some((c) => c.hanzi === hanzi);
  if (exists) return state;
  const id = `u-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const order = -Date.now(); // tutor mistakes jump the new-card queue
  return {
    ...state,
    cards: { ...state.cards, [id]: { id, hanzi, pinyin, english, mode: "read", source, order, ...newCardState() } },
  };
}
