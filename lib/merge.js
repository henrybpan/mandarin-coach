// Three-way merge of two devices' progress. `base` is the state both devices last agreed on
// (null on a device that never synced). Counters add what each side earned since base,
// cards keep the most recent review, and settings/chat keep whichever side changed.

const num = (x) => (typeof x === "number" && Number.isFinite(x) ? x : 0);
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

// remote + whatever local earned since base (never negative).
const addDelta = (b, l, r) => num(r) + Math.max(0, num(l) - num(b));

function mergeCounterMap(b = {}, l = {}, r = {}) {
  const out = { ...r };
  for (const k of Object.keys(l)) out[k] = addDelta(b?.[k], l[k], r?.[k]);
  return out;
}

function mergeDays(b = {}, l = {}, r = {}) {
  const out = { ...r };
  for (const k of Object.keys(l)) out[k] = mergeCounterMap(b?.[k], l[k], r?.[k]);
  return out;
}

function mergeCards(l = {}, r = {}) {
  const out = { ...r };
  for (const [id, c] of Object.entries(l)) {
    const o = r[id];
    const localNewer = !o || num(c.last) > num(o.last) || (num(c.last) === num(o.last) && num(c.reps) >= num(o.reps));
    out[id] = localNewer ? c : o;
  }
  return out;
}

function mergeBadges(l = {}, r = {}) {
  const out = { ...r };
  for (const [id, at] of Object.entries(l)) out[id] = out[id] ? Math.min(out[id], at) : at;
  return out;
}

function mergeGame(b = {}, l = {}, r = {}) {
  return {
    ...r,
    xp: addDelta(b.xp, l.xp, r.xp),
    perfectDrills: addDelta(b.perfectDrills, l.perfectDrills, r.perfectDrills),
    naturalSentences: addDelta(b.naturalSentences, l.naturalSentences, r.naturalSentences),
    sceneTurns: mergeCounterMap(b.sceneTurns, l.sceneTurns, r.sceneTurns),
    badges: mergeBadges(l.badges, r.badges),
    bestCombo: Math.max(num(l.bestCombo), num(r.bestCombo)),
    combo: num(l.combo),
  };
}

// Date counts add up; a missed line keeps whichever device practiced it last.
function mergeDating(b = {}, l = {}, r = {}) {
  const people = { ...(r.people || {}) };
  for (const [id, p] of Object.entries(l.people || {})) {
    const other = r.people?.[id] || {}, was = b.people?.[id] || {};
    const latest = num(p.last) >= num(other.last) ? p : other;
    people[id] = { ...latest, dates: addDelta(was.dates, p.dates, other.dates), wins: addDelta(was.wins, p.wins, other.wins), best: Math.max(num(p.best), num(other.best)) };
  }
  const grudges = { ...(r.grudges || {}) };
  for (const [id, g] of Object.entries(l.grudges || {})) if (!grudges[id] || num(g.at) >= num(grudges[id].at)) grudges[id] = g;
  // same rule for words you've learned: latest practice wins
  const words = { ...(r.words || {}) };
  for (const [zh, w] of Object.entries(l.words || {})) if (!words[zh] || num(w.at) >= num(words[zh].at)) words[zh] = w;
  const nights = { ...(r.nights || {}) };
  for (const [id, n] of Object.entries(l.nights || {})) {
    const other = r.nights?.[id] || {};
    const quickest = [n.think, other.think].filter((t) => num(t) > 0);
    nights[id] = {
      ...(num(n.last) >= num(other.last) ? n : other),
      runs: addDelta(b.nights?.[id]?.runs, n.runs, other.runs), won: n.won || other.won || null,
      think: quickest.length ? Math.min(...quickest) : null,
    };
  }
  return { people, grudges, words, nights };
}

const unionBy = (key, ...lists) => {
  const seen = new Map();
  for (const x of lists.flat()) if (x && !seen.has(key(x))) seen.set(key(x), x);
  return [...seen.values()];
};

// Keep local only when this device changed it since the last sync.
const pickChanged = (b, l, r, hasBase) => (r === undefined ? l : hasBase && !same(b, l) ? l : r);

export function mergeStates(base, local, remote) {
  if (!remote) return local;
  const hasBase = !!base;
  const b = base || {};
  return {
    ...remote,
    cards: mergeCards(local.cards, remote.cards),
    days: mergeDays(b.days, local.days, remote.days),
    game: mergeGame(b.game || {}, local.game || {}, remote.game || {}),
    dating: mergeDating(b.dating, local.dating, remote.dating),
    toneLog: unionBy((x) => x.t, remote.toneLog || [], local.toneLog || []).sort((x, y) => x.t - y.t).slice(-500),
    voice: [...new Set([...(remote.voice || []), ...(local.voice || [])])].slice(-30),
    settings: pickChanged(b.settings, local.settings, remote.settings, hasBase),
    chat: pickChanged(b.chat, local.chat, remote.chat, hasBase),
  };
}

// What gets uploaded: blob: audio URLs only work on the device that recorded them,
// and the passcode stays on each device.
export function forSync(state) {
  const chat = state.chat
    ? { ...state.chat, messages: (state.chat.messages || []).map(({ audioUrl, ...m }) => m) }
    : state.chat;
  const { tutorPasscode, ...settings } = state.settings || {};
  return { ...state, chat, settings };
}
