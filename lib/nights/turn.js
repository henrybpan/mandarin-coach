// Checks what comes in from the browser and what comes back from the AI.
import { NIGHTS, nightById, partsFor, TABLE, wordByZh } from "./story.js";
import { pinyin } from "pinyin-pro";
import { hasChinese, newWordsIn, staysInReach } from "./vocab.js";

const MAX = { audio: 1_500_000, turns: 40, text: 300, twist: 99 };
const bad = (error) => ({ ok: false, error });
const text = (v, max = MAX.text) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const ASKING = /\bhow (do|would|can) (i|you) say\b|\bwhat does .* mean\b|\bwhat('s| is) .* in chinese\b/i;
const HEARD_MAX = 120;
const pair = (v) => (hasChinese(v?.zh) ? { zh: text(v.zh), en: text(v.en) } : null);

function speech(body) {
  if (body.audio === undefined) return { said: text(body.said) };
  if (typeof body.audio !== "string" || body.audio.length > MAX.audio || !/^[A-Za-z0-9+/]+=*$/.test(body.audio)) return null;
  return { audio: body.audio };
}

export function readRequest(body) {
  const night = nightById(body?.night);
  if (!night) return bad("Unknown night.");
  const spoken = speech(body);
  if (!spoken) return bad("That recording is too long.");
  if (body.mode === "check") {
    const build = night.builds[body.build] || pair(body.fix);
    if (!build) return bad("Unknown line.");
    const task = build.ask ? build : { ask: `Say: ${build.en}`, say: build.zh };
    if (!spoken.audio && !spoken.said) return bad("Say or type something first.");
    return { ok: true, data: { mode: "check", ...spoken, ask: task.ask, say: task.say } };
  }
  if (!Array.isArray(body.history) || body.history.length > MAX.turns) return bad("That conversation is too long.");
  const history = body.history
    .filter((h) => h && (h.who === "her" || h.who === "him"))
    .map((h) => ({ who: h.who, text: text(h.text), ok: h.ok !== false })) // ok: she understood it;
  const reached = (Array.isArray(body.reached) ? body.reached : []).filter((g) => typeof g === "string" && /^[a-z]{1,12}$/.test(g)).slice(0, 5);
  if (history.length && !spoken.audio && !spoken.said) return bad("Say or type something first.");
  const review = (Array.isArray(body.review) ? body.review : []).filter((zh) => typeof zh === "string" && wordByZh(zh)).slice(0, 4);
  return {
    ok: true,
    data: {
      mode: "talk", ...spoken, night: night.id, place: body.place === "table" ? "table" : "date", history, review, reached,
      twist: Number.isInteger(body.twist) ? Math.abs(body.twist) % MAX.twist : 0,
      turnsLeft: Math.min(12, Math.max(1, Number(body.turnsLeft) || 1)), again: body.again === true,
    },
  };
}

export function parseJson(raw) {
  const start = raw.indexOf("{"), end = raw.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("No JSON in the reply");
  return JSON.parse(raw.slice(start, end + 1));
}

const letters = (t) => t.normalize("NFD").replace(/[^a-zA-Z]/g, "").toLowerCase();

/** The characters for pinyin he typed, or null if they don't spell what he typed (so a translation never counts). */
export function charactersFor(typed, zh) {
  const runs = text(zh).match(/\p{Script=Han}+/gu);
  if (!runs || !typed || hasChinese(typed)) return null;
  const spelled = letters(typed);
  return runs.every((run) => spelled.includes(letters(pinyin(run, { toneType: "none" })))) ? text(zh) : null;
}

export function readCheck(raw, typed) {
  const r = parseJson(raw);
  if (typeof r.ok !== "boolean") throw new Error("No verdict in the reply");
  const heard = charactersFor(typed, r.characters) || text(r.heard);
  return { heard, ok: r.ok && hasChinese(heard), note: text(r.note) };
}

/** The Chinese in her last two lines that comes back word for word (short bits like 你呢 don't count). */
function repeats(line, history) {
  const chunks = (t) => (t.replace(/\s/g, "").match(/\p{Script=Han}{4,}/gu) || []).map((c) => c.replace(/呢$/, ""));
  const before = history.filter((h) => h.who === "her").slice(-2).flatMap((h) => chunks(h.text));
  return chunks(line).some((c) => before.includes(c));
}

/** Her word that a goal is done isn't enough: he has to have said it, and she has to have answered. Nor is it needed when he plainly did. */
function goalsMet({ goals, claimed, history, heard, understood, line }) {
  if (understood === "no") return [];
  const lines = (who, last) => [...history.filter((h) => h.who === who && h.ok !== false).map((h) => h.text), last];
  const his = lines("him", heard), hers = lines("her", line);
  const plainly = (g) => g.sure?.test(heard) && (!g.hers || g.hers.test(line));
  const overall = (g) => claimed?.[g.id] === true && his.some((t) => g.said.test(t)) && (!g.hers || hers.some((t) => g.hers.test(t)));
  return goals
    .filter((g) => plainly(g) || overall(g))
    .map((g) => g.id);
}

/** Throws when she broke a rule, so another model gets a go. `strict: false` lets extra words through. */
export function readTurn(raw, { night, place, opening = false, strict = true, history = [], voice = false, typed = "" }) {
  const r = parseJson(raw);
  const say = pair({ zh: r.line, en: r.line_en });
  if (!say?.en) throw new Error("She said nothing in Chinese");
  const newWord = pair(r.new_word);
  if (strict && !staysInReach(say.zh, partsFor(night))) throw new Error("She used words he hasn't learned");
  const goals = (place === "table" ? TABLE : nightById(night)).goals;
  const heard = opening ? "" : charactersFor(typed, r.characters) || text(r.heard);
  if (heard.length > HEARD_MAX || /\n|\b(You|Him):/.test(heard)) throw new Error("She wrote down more than he said");
  if (strict && !opening && !heard && (voice || text(r.meaning))) throw new Error("She answered something but didn't write down what");
  const spokeChinese = hasChinese(heard);
  if (strict && ASKING.test(heard) && !pair(r.teach)) throw new Error("He asked for a word and didn't get it");
  const understood = opening ? "yes" : !spokeChinese ? "no" : ["yes", "partly", "no"].includes(r.understood) ? r.understood : "partly";
  if (strict && understood === "yes" && repeats(say.zh, history)) throw new Error("She already asked that");
  const better = pair(r.better);
  return {
    heard, meaning: text(r.meaning), understood, say,
    better: opening || better?.zh === heard ? null : better,
    teach: opening || (spokeChinese && understood === "yes") ? null : pair(r.teach),
    newWord: newWord && newWordsIn(say.zh, partsFor(night)).some((w) => w.includes(newWord.zh) || newWord.zh.includes(w)) ? newWord : null,
    mood: ["charmed", "offended"].includes(r.mood) ? r.mood : null,
    goals: opening ? [] : goalsMet({ goals, claimed: r.goals, history, heard, understood, line: say.zh }),
  };
}

export const NIGHT_IDS = NIGHTS.map((n) => n.id);
