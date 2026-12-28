import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { CUES, cueFor, judgeLine, interestFor, addInterest, settleDate, settleMakeup, dueGrudges, emptyDating, moveThreat, pulled, settleTable, WIN_AT, REVIEW_DAYS } from "../lib/dating/engine.js";
import { DATES, lineById } from "../lib/dating/vivian.js";
import { BOTTLE, CAST, portrait, RIVAL, SCENES } from "../lib/dating/cast.js";
import { missedPlays, practiceBeats, roastsFor } from "../lib/dating/boys.js";
import { syllables, toPinyin } from "../lib/pinyin.js";
import { tally, verdictFor } from "../lib/pitch.js";
import { mergeStates } from "../lib/merge.js";

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 26);
const sugar = lineById("v2b");
const sure = (t) => [1, 2, 3, 4].map((x) => (x === t ? 0.97 : 0.01));
// Pretend the speaker produced `said` tones for a line.
const hear = (line, changes = {}) => ({
  ok: true,
  results: syllables(line.zh).map((s, i) => {
    const probs = i in changes ? changes[i] : sure(s.tone || 1);
    return { ...s, ...verdictFor(s.tone, probs), probs };
  }),
});

test("saying it right is clean", () => assert.equal(judgeLine(sugar, hear(sugar)).outcome, "clean"));

test("táng said as tāng becomes soup", () => {
  const out = judgeLine(sugar, hear(sugar, { 5: sure(1) }));
  assert.equal(out.outcome, "slip");
  assert.equal(out.slip.en, "soup");
});

test("every bold line has a trap that each of its slip tones triggers", () => {
  for (const date of Object.values(DATES)) for (const { bold } of [...date.beats, ...date.table.beats]) {
    assert.ok(bold.slips.length, bold.zh);
    for (const slip of bold.slips) for (const at of slip.at) for (const t of slip.heard) {
      const syl = syllables(bold.zh)[at];
      assert.ok(slip.want.includes(syl.char), `${bold.zh} trap points at ${syl.char}`);
      assert.notEqual(syl.tone, t);
      assert.equal(judgeLine(bold, hear(bold, { [at]: sure(t) })).slip, slip);
    }
  }
});

const maybeSoup = [0.7, 0.15, 0.08, 0.07]; // probably tāng, but not certain

test("an unsure reading is never punished", () => {
  const unsure = [0.45, 0.24, 0.16, 0.15];
  const out = judgeLine(sugar, hear(sugar, { 5: unsure, 1: unsure }));
  assert.equal(out.outcome, "clean");
});

test("when she can't tell sugar from soup she asks once, then gives you the benefit of the doubt", () => {
  const heard = hear(sugar, { 5: maybeSoup });
  const first = judgeLine(sugar, heard);
  assert.equal(first.outcome, "ask");
  assert.equal(first.slip.en, "soup");
  assert.equal(judgeLine(sugar, heard, { asked: true }).outcome, "clean");
  assert.equal(judgeLine(sugar, hear(sugar, { 5: sure(1) }), { asked: true }).outcome, "slip");
});

test("swallowing the trap word doesn't count as getting it right", () => {
  assert.equal(judgeLine(sugar, hear(sugar, { 5: null })).outcome, "unheard");
  assert.equal(judgeLine(sugar, hear(sugar, { 0: null })).outcome, "clean");
});

test("syllables the checker isn't sure about stay out of the score", () => {
  assert.deepEqual(tally(hear(sugar).results), { correct: 6, total: 6 });
  assert.deepEqual(tally(hear(sugar, { 5: maybeSoup, 0: sure(1) }).results), { correct: 4, total: 5 });
});

test("a wrong tone sinks a short line, but one stray tone doesn't sink a long one", () => {
  const hi = lineById("v1s");
  assert.equal(judgeLine(hi, hear(hi, { 1: sure(1) })).outcome, "miss");
  assert.equal(judgeLine(sugar, hear(sugar, { 0: sure(1) })).outcome, "clean");
  assert.equal(judgeLine(sugar, hear(sugar, { 0: sure(1), 1: sure(2) })).outcome, "miss");
});

test("a low tone that turns into a rising one gets its own hint", () => {
  const [ni, hao] = syllables("你好");
  assert.match(cueFor(ni), /another low tone/);
  assert.equal(cueFor(hao), CUES[3]);
  assert.equal(cueFor(syllables("糖")[0]), CUES[2]);
});

test("lines read the way people say them", () => {
  assert.equal(toPinyin("我周五有空"), "wǒ zhōu wǔ yǒu kòng");
  assert.equal(toPinyin("谁教你的"), "shéi jiāo nǐ de");
  assert.equal(toPinyin("我朋友"), "wǒ péng you");
  assert.equal(syllables("谢谢")[1].tone, 0);
});

test("no voice means try again, not a miss", () => {
  assert.equal(judgeLine(sugar, { ok: false, results: [] }).outcome, "unheard");
  assert.equal(judgeLine(sugar, null).outcome, "unheard");
});

test("playing it safe can't win her over; bold lines can", () => {
  const all = (kind) => Array.from({ length: 6 }).reduce((n) => addInterest(n, interestFor(kind, 1)), 0);
  assert.ok(all("safe") < WIN_AT);
  assert.equal(all("bold"), 100);
  assert.ok(interestFor("bold", 1) > interestFor("bold", 2));
  assert.equal(interestFor("bold", 9), 0);
});

const play = (lineId, over = {}) => ({ lineId, kind: "bold", attempts: 1, clean: true, heard: "", ...over });

test("winning pulls her and remembers only the lines you missed", () => {
  const { dating, won } = settleDate(emptyDating(), { person: "vivian", interest: 80, finished: true, plays: [play("v1b"), play("v2b", { attempts: 2, heard: "soup" })] }, NOW);
  assert.ok(won);
  assert.equal(pulled(dating), 1);
  assert.deepEqual(Object.keys(dating.grudges), ["v2b"]);
  assert.equal(dueGrudges(dating, "vivian", NOW).length, 0);
  assert.equal(dueGrudges(dating, "vivian", NOW + DAY).length, 1);
});

test("if the rival gets there she's gone, however well it was going", () => {
  const { dating, won } = settleDate(emptyDating(), { person: "vivian", interest: 90, finished: true, sniped: true, plays: [play("v1b")] }, NOW);
  assert.equal(won, false);
  assert.equal(pulled(dating), 0);
  assert.equal(dating.people.vivian.dates, 1);
});

test("wrong tones bring the rival closer, a clean bold line backs him off, a free outcome doesn't move him", () => {
  const step = (from, outcome, kind = "bold", attempt = 1) => moveThreat(from, { outcome, kind, attempt }, RIVAL);
  assert.equal(step(0, "slip"), 1);
  assert.equal(step(1, "miss"), 2);
  assert.equal(step(2, "clean"), 1);
  assert.equal(step(2, "clean", "safe"), 2);
  assert.equal(step(2, "clean", "bold", 2), 2);
  assert.equal(step(0, "clean"), 0);
  assert.equal(step(2, "ask"), 2);
  assert.equal(step(2, "unheard"), 2);
  assert.equal(step(RIVAL.limit, "slip"), RIVAL.limit);
  for (const threat of [RIVAL, BOTTLE]) assert.equal(threat.status.length, threat.limit + 1);
});

test("at the table every wrong word is a pour, and nothing refills the bottle", () => {
  const pour = (from, outcome) => moveThreat(from, { outcome, kind: "bold", attempt: 1 }, BOTTLE);
  assert.equal(pour(0, "slip"), 1);
  assert.equal(pour(2, "miss"), BOTTLE.limit);
  assert.equal(pour(2, "clean"), 2);
  assert.equal(pour(1, "ask"), 1);
});

test("getting her back from the table turns the loss into a pull; failing leaves it a loss", () => {
  const lost = settleDate(emptyDating(), { person: "vivian", interest: 30, finished: true, sniped: true, plays: [] }, NOW).dating;
  const won = settleTable(lost, { person: "vivian", won: true, plays: [play("t1b"), play("t2b", { attempts: 2, heard: "uncle" })] }, NOW + 1);
  assert.equal(pulled(won), 1);
  assert.deepEqual([won.people.vivian.dates, won.people.vivian.wins, won.people.vivian.lastWon], [1, 1, true]);
  assert.deepEqual(Object.keys(won.grudges), ["t2b"]);
  const failed = settleTable(lost, { person: "vivian", won: false, plays: [play("t1b", { clean: false, heard: "goose" })] }, NOW + 1);
  assert.equal(pulled(failed), 0);
  assert.ok(failed.grudges.t1b);
});

test("the boys roast what you actually said, then make you say it right", () => {
  const plays = [play("v1b"), play("v4b", { clean: false, attempts: 3, heard: "sleep" }), play("v1s", { kind: "safe", attempts: 2 })];
  const roasts = roastsFor(plays).map((r) => r.text);
  assert.ok(roasts.some((t) => t.includes("sleep")));
  assert.deepEqual(missedPlays(plays).map((p) => p.lineId), ["v4b", "v1s"]);
  const beats = practiceBeats(plays);
  assert.equal(beats[0].bold.id, "v4b");
  assert.equal(beats[1].safe.id, "v1s");
  assert.match(beats[0].react(beats[0].bold.slips[0]).zh, /睡觉/);
  assert.ok(roastsFor([play("v1s", { kind: "safe" })]).length > 1); // lost by playing it safe
});

test("every trap has a roast", () => {
  for (const date of Object.values(DATES)) for (const { bold } of [...date.beats, ...date.table.beats]) for (const slip of bold.slips) assert.ok(slip.roast, slip.en);
});

test("walking out keeps your misses but doesn't count as a date", () => {
  const { dating, won } = settleDate(emptyDating(), { person: "vivian", interest: 90, finished: false, plays: [play("v2b", { clean: false, attempts: 3 })] }, NOW);
  assert.equal(won, false);
  assert.equal(dating.people.vivian, undefined);
  assert.ok(dating.grudges.v2b);
});

test("a missed line comes back after 1, 3 and 7 days, then it's settled; a new miss restarts it", () => {
  let d = settleDate(emptyDating(), { person: "vivian", interest: 0, finished: true, plays: [play("v2b", { clean: false })] }, NOW).dating;
  let now = NOW;
  for (const days of REVIEW_DAYS) {
    assert.equal(d.grudges.v2b.due, now + days * DAY);
    now = d.grudges.v2b.due;
    d = settleMakeup(d, [play("v2b")], now).dating;
  }
  assert.equal(d.grudges.v2b.due, null);
  assert.equal(dueGrudges(d, "vivian", now + 365 * DAY).length, 0);
  const again = settleMakeup({ ...d, grudges: { v2b: { ...d.grudges.v2b, box: 2, due: now } } }, [play("v2b", { attempts: 2 })], now).dating;
  assert.equal(again.grudges.v2b.due, now + DAY);
});

test("two devices: dates add up and the latest practice wins", () => {
  const base = { cards: {}, dating: { people: { vivian: { dates: 1, wins: 1, best: 70, last: 1 } }, grudges: { v2b: { lineId: "v2b", at: 1, due: 5 } } } };
  const phone = { ...base, dating: { people: { vivian: { dates: 2, wins: 1, best: 60, last: 9 } }, grudges: { v2b: { lineId: "v2b", at: 9, due: null } } } };
  const laptop = { ...base, dating: { ...base.dating } };
  const m = mergeStates(base, phone, laptop).dating;
  assert.deepEqual(m.people.vivian, { dates: 2, wins: 1, best: 70, last: 9 });
  assert.equal(m.grudges.v2b.due, null);
  assert.equal(mergeStates(null, phone, { cards: {} }).dating.people.vivian.dates, 2); // cloud copy from before the game
});

test("the rival and both endings have art on disk", () => {
  for (const src of [RIVAL.img, SCENES.gone.src, SCENES.soondubu.src, SCENES.table.src, ...Object.values(SCENES.table.moods)]) assert.ok(existsSync(new URL(`../public${src}`, import.meta.url)), src);
});

test("everyone is an adult with a portrait on disk", () => {
  for (const p of CAST) {
    assert.ok(p.age >= 21, p.name);
    for (const mood of [undefined, ...(p.moods || [])]) assert.ok(existsSync(new URL(`../public${portrait(p, mood)}`, import.meta.url)), p.name);
  }
});
