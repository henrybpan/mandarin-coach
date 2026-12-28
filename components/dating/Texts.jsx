"use client";
import { useState } from "react";
import { BOTTLE, personById, RIVAL, SCENES } from "../../lib/dating/cast";
import { DATES, lineById } from "../../lib/dating/vivian";
import { practiceBeats } from "../../lib/dating/boys";
import { datingOf, dueGrudges, pulled, settleDate, settleMakeup, settleTable } from "../../lib/dating/engine";
import { addXp } from "../../lib/game";
import { bumpDay } from "../../lib/store";
import DateScreen from "./DateScreen";
import Night from "../night/Night";
import Inbox from "./Inbox";
import Outcome, { Bottled, Lost } from "./Outcome";
import Soondubu from "./Soondubu";

const XP_PER_LINE = { bold: 12, safe: 6 };

// Lines she's bringing up again, as single-choice beats.
const makeupBeats = (grudges) =>
  grudges.map((g) => {
    const line = lineById(g.lineId);
    const kind = line.slips ? "bold" : "safe";
    return { she: { zh: "再说一次。", en: g.heard ? `Last time I heard “${g.heard}”. Say it again.` : "Say this one again." }, [kind]: line };
  });

function logPractice(state, plays) {
  const now = Date.now();
  const spoken = plays.reduce((s, p, i) => {
    const next = bumpDay(s, "toneDrills");
    if (!p.total) return next;
    // each entry needs its own time: syncing tells them apart by it
    return { ...next, toneLog: [...next.toneLog, { t: now + i, item: p.zh, correct: p.correct, total: p.total }].slice(-500) };
  }, state);
  const xp = plays.filter((p) => p.clean).reduce((n, p) => n + Math.round(XP_PER_LINE[p.kind] / p.attempts), 0);
  return xp ? addXp(spoken, xp) : spoken;
}

/**
 * The home screen and everything a night out can turn into:
 * inbox -> night (a real conversation, see components/night), or the older tone-trap date:
 * inbox -> date -> pulled | lost -> table -> pulled | bottled -> boys (soondubu) -> practice -> boys -> inbox,
 * plus make-up sessions.
 */
export default function Texts({ state, update, refMid, onVoice, onBusy }) {
  const [scene, setScene] = useState({ name: "inbox" });
  const go = (next) => { setScene(next); onBusy(Boolean(next.beats) || next.name === "night"); window.scrollTo(0, 0); };
  const dating = datingOf(state);
  const home = () => go({ name: "inbox" });

  const startDate = (id) => go({ name: "date", id, beats: DATES[id].beats, run: Date.now() });
  const startMakeup = (id) => go({ name: "makeup", id, beats: makeupBeats(dueGrudges(dating, id)), run: Date.now() });
  const startPractice = () => go({ ...scene, name: "practice", beats: practiceBeats(scene.plays), run: Date.now() });

  function endDate({ plays, interest, finished, sniped }) {
    const settle = (d) => settleDate(d, { person: scene.id, plays, interest, finished, sniped });
    const { won, dating: after } = settle(dating);
    if (plays.length) update((s) => logPractice({ ...s, dating: settle(datingOf(s)).dating }, plays));
    if (!finished) { home(); return; }
    go({ name: won ? "outcome" : "lost", id: scene.id, plays, interest, sniped, pulled: pulled(after) });
  }

  const crashTable = () => go({ ...scene, name: "table", beats: DATES[scene.id].table.beats, run: Date.now() });

  function endTable({ plays, finished, sniped }) {
    const won = finished && !sniped;
    const settle = (d) => settleTable(d, { person: scene.id, plays, won });
    if (plays.length) update((s) => logPractice({ ...s, dating: settle(datingOf(s)) }, plays));
    if (!finished) { home(); return; }
    // the boys heard about the whole night, not just the table
    go({ name: won ? "outcome" : "bottled", id: scene.id, table: true, crashed: true, plays: won ? plays : [...plays, ...scene.plays], pulled: pulled(settle(dating)) });
  }

  function endMakeup({ plays, finished }) {
    if (plays.length) update((s) => logPractice({ ...s, dating: settleMakeup(datingOf(s), plays).dating }, plays));
    if (!finished) { home(); return; }
    go({ name: "outcome", id: scene.id, plays, makeup: true });
  }

  // Practice right after a loss counts as practice, but the lines still come back tomorrow.
  function endPractice({ plays, finished }) {
    if (plays.length) update((s) => logPractice(s, plays));
    if (!finished) { home(); return; }
    go({ name: "boys", id: scene.id, plays: scene.plays, sniped: scene.sniped, crashed: scene.crashed, fixed: plays });
  }

  const person = scene.id && scene.name !== "night" ? personById(scene.id) : null;
  const boys = () => go({ ...scene, name: "boys" });
  const again = () => startDate(scene.id);
  const talk = { person, beats: scene.beats, refMid, rate: state.settings.speechRate, onVoice };
  switch (scene.name) {
    case "date": return <DateScreen key={scene.run} {...talk} threat={RIVAL} onEnd={endDate} />;
    case "table": return <DateScreen key={scene.run} {...talk} scene={SCENES.table} threat={BOTTLE} title="The Cluely table. One shot." onEnd={endTable} />;
    case "makeup": return <DateScreen key={scene.run} {...talk} title="Making it up to her" onEnd={endMakeup} />;
    case "practice": return <DateScreen key={scene.run} {...talk} scene={SCENES.soondubu} title="Soondubu with the boys" onEnd={endPractice} />;
    case "lost": return <Lost person={person} sniped={scene.sniped} interest={scene.interest} onTable={crashTable} onBoys={boys} onAgain={again} />;
    case "bottled": return <Bottled onBoys={boys} onAgain={again} />;
    case "boys": return <Soondubu plays={scene.plays} sniped={scene.sniped} crashed={scene.crashed} fixed={scene.fixed} onPractice={startPractice} onAgain={again} onClose={home} />;
    case "outcome": return <Outcome person={person} makeup={scene.makeup} table={scene.table} plays={scene.plays} pulled={scene.pulled} ending={scene.makeup ? null : scene.table ? DATES[scene.id].table.win : DATES[scene.id].win} onClose={home} onAgain={scene.makeup ? null : again} />;
    case "night": return <Night key={scene.run} id={scene.id} state={state} update={update} refMid={refMid} onVoice={onVoice} onClose={home} />;
    default: return <Inbox state={state} onNight={(id) => go({ name: "night", id, run: Date.now() })} onDate={startDate} onMakeup={startMakeup} />;
  }
}
